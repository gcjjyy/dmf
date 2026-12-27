// Accounts, sign-ins and results in one SQLite file. Every call is synchronous
// and short, because it runs between two ticks of the match loop.
import { DatabaseSync } from 'node:sqlite'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { dirname } from 'node:path'

const RECENT=20
const RANKED=100
// A browser that is never used again never signs out. Keep the newest ones.
const DEVICES=20

// PRAGMA user_version counts the steps a file has been through. Append new
// steps, never change an old one. The owner opens the file with sqlite3 3.34,
// so newer schema features such as STRICT tables are out of reach. All times
// are milliseconds since 1970. Ids are never reused, results point to them.
const steps=[`
  CREATE TABLE users(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    key TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL
  );
  CREATE TABLE sessions(
    token TEXT PRIMARY KEY,
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX sessions_user ON sessions(user,expires);
  CREATE TABLE matches(
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    winner INTEGER NOT NULL REFERENCES users(id),
    loser INTEGER NOT NULL REFERENCES users(id),
    winner_fighter INTEGER NOT NULL,
    loser_fighter INTEGER NOT NULL,
    winner_rounds INTEGER NOT NULL,
    loser_rounds INTEGER NOT NULL,
    ending TEXT NOT NULL,
    seconds INTEGER NOT NULL,
    ended INTEGER NOT NULL,
    CHECK(winner<>loser)
  );
  CREATE INDEX matches_winner ON matches(winner);
  CREATE INDEX matches_loser ON matches(loser);
`,`
  CREATE INDEX sessions_expires ON sessions(expires);
`]

export function openStore(path){
  if(path!==':memory:'){
    // SQLite gives its side files the mode of the main one.
    mkdirSync(dirname(path),{recursive:true,mode:0o700})
    closeSync(openSync(path,'a',0o600))
  }
  // Another process holds the write lock for a moment at most. Waiting longer
  // than this would be visible in every running match.
  const db=new DatabaseSync(path,{timeout:250,enableForeignKeyConstraints:true})
  db.exec('PRAGMA journal_mode=WAL')
  db.exec('PRAGMA synchronous=NORMAL')

  function transaction(work){
    db.exec('BEGIN IMMEDIATE')
    try {
      const value=work()
      db.exec('COMMIT')
      return value
    } catch(error) {
      try {db.exec('ROLLBACK')} catch {}
      throw error
    }
  }
  const version=()=>db.prepare('PRAGMA user_version').get().user_version
  if(version()<steps.length)transaction(()=>{
    for(let n=version();n<steps.length;n++)db.exec(steps[n]+';PRAGMA user_version='+(n+1))
  })
  if(version()>steps.length)throw new Error('The database was written by a newer version: '+path)

  const sql=text=>db.prepare(text)
  const byKey=sql('SELECT id,name,password,wins,losses FROM users WHERE key=?')
  const current=sql('SELECT 1 FROM users WHERE id=? AND password=?')
  const byId=sql('SELECT id,name,wins,losses FROM users WHERE id=?')
  const addUser=sql('INSERT INTO users(name,key,password,created) VALUES(?,?,?,?) ON CONFLICT(key) DO NOTHING')
  const setPassword=sql('UPDATE users SET password=? WHERE id=?')
  const addSession=sql('INSERT INTO sessions(token,user,expires) VALUES(?,?,?)')
  const bySession=sql('SELECT u.id,u.name,u.wins,u.losses,s.expires FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?')
  const renew=sql('UPDATE sessions SET expires=? WHERE token=?')
  const dropSession=sql('DELETE FROM sessions WHERE token=?')
  const dropSessions=sql('DELETE FROM sessions WHERE user=?')
  const dropExpired=sql('DELETE FROM sessions WHERE expires<=?')
  const dropOldest=sql('DELETE FROM sessions WHERE token IN (SELECT token FROM sessions WHERE user=? ORDER BY expires DESC LIMIT -1 OFFSET ?)')
  const addMatch=sql('INSERT INTO matches(winner,loser,winner_fighter,loser_fighter,winner_rounds,loser_rounds,ending,seconds,ended) VALUES(?,?,?,?,?,?,?,?,?)')
  const win=sql('UPDATE users SET wins=wins+1 WHERE id=?')
  const lose=sql('UPDATE users SET losses=losses+1 WHERE id=?')
  // Two index walks of at most twenty steps each, however long a career is.
  const recent=sql(`SELECT m.*,w.name AS winner_name,l.name AS loser_name FROM (
      SELECT * FROM (SELECT * FROM matches WHERE winner=:id ORDER BY id DESC LIMIT :count)
      UNION ALL
      SELECT * FROM (SELECT * FROM matches WHERE loser=:id ORDER BY id DESC LIMIT :count)
    ) m JOIN users w ON w.id=m.winner JOIN users l ON l.id=m.loser ORDER BY m.id DESC LIMIT :count`)
  // Most wins first, then fewest losses. Equal records share a place.
  const ranked=sql(`SELECT id,name,wins,losses,RANK() OVER (ORDER BY wins DESC,losses) AS place
    FROM users WHERE wins+losses>0 ORDER BY place,id LIMIT ?`)
  const placed=sql('SELECT COUNT(*) AS above FROM users WHERE wins>:wins OR (wins=:wins AND losses<:losses AND wins+losses>0)')
  const played=sql('SELECT COUNT(*) AS count FROM users WHERE wins+losses>0')
  // The last row of a user is the fighter played most, the more recent one of two.
  const favourites=sql(`SELECT user,fighter FROM (
      SELECT winner AS user,winner_fighter AS fighter,id FROM matches
      UNION ALL SELECT loser,loser_fighter,id FROM matches
    ) GROUP BY user,fighter ORDER BY COUNT(*),MAX(id)`)
  // Reads every match, so it is kept until the next result.
  let table=null
  const card=row=>row?{id:row.id,name:row.name,wins:row.wins,losses:row.losses}:null

  return {
    account(key){
      const row=byKey.get(key)
      return row?{user:card(row),password:row.password}:null
    },
    user:id=>card(byId.get(id)),
    // null when somebody else took the name in the meantime.
    addUser({name,key,password}){
      const {changes,lastInsertRowid}=addUser.run(name,key,password,Date.now())
      return changes?card(byId.get(lastInsertRowid)):null
    },
    // A new password also ends every sign-in made with the old one.
    setPassword(id,password){
      transaction(()=>{
        setPassword.run(password,id)
        dropSessions.run(id)
      })
    },
    addSession(token,user,expires,now=Date.now(),sealed){
      return transaction(()=>{
        // A reset in another process may have finished during verification.
        // Check under the same write lock as the insert.
        if(sealed!==undefined&&!current.get(user,sealed))return false
        dropExpired.run(now)
        // Make room first. Tied expiry times cannot evict the new token.
        dropOldest.run(user,DEVICES-1)
        addSession.run(token,user,expires)
        return true
      })
    },
    session(token,now=Date.now()){
      const row=bySession.get(token,now)
      return row?{user:card(row),expires:row.expires}:null
    },
    renew(token,expires){renew.run(expires,token)},
    dropSession(token){dropSession.run(token)},
    // The row and both counters belong together, or the record stops adding up.
    record({winner,loser,ending,seconds}){
      table=null
      return transaction(()=>{
        addMatch.run(winner.user.id,loser.user.id,winner.fighter,loser.fighter,winner.rounds,loser.rounds,
          ending,seconds,Date.now())
        win.run(winner.user.id)
        lose.run(loser.user.id)
        return {winner:card(byId.get(winner.user.id)),loser:card(byId.get(loser.user.id))}
      })
    },
    history(id){
      return recent.all({id,count:RECENT}).map(row=>{
        const [mine,theirs]=row.winner===id?['winner','loser']:['loser','winner']
        return {
          ended:row.ended,won:row.winner===id,ending:row.ending,fighter:row[mine+'_fighter'],
          rounds:[row[mine+'_rounds'],row[theirs+'_rounds']],
          opponent:{id:row[theirs],name:row[theirs+'_name'],fighter:row[theirs+'_fighter']}
        }
      })
    },
    // Everybody who has finished an online match, the first hundred of them listed.
    ranking(){
      if(!table){
        const fighters=new Map(favourites.all().map(({user,fighter})=>[user,fighter]))
        table={players:played.get().count,
          ranking:ranked.all(RANKED).map(row=>({place:row.place,...card(row),fighter:fighters.get(row.id)}))}
      }
      return table
    },
    place:({wins,losses})=>wins+losses?placed.get({wins,losses}).above+1:null,
    close(){db.close()}
  }
}
