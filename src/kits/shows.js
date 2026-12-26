// How the moves of the twelve look and sound. Only the page needs this, the rules
// are in the files next to it.
//
// moves    painters by the id of a move, see arena-moves.js
// shots    painters of what a move sends out, by its id
// gone     painters of what is left of that when it is broken or its time is over
// scene    the place a super move happens in, see arena-super.js
// face     how the camera sees the face when a super move begins
// sounds   by the id of a move: [[frame, gain, recipe, condition, seconds], ...], see
//          sound-play.js
// words    all the letters that are painted besides the names, so that a page can ask for
//          them in time
import {movesOf} from '../kits.js'
import {roster} from '../roster.js'
import {show as s1} from './01-pishikid-show.js'
import {show as s2} from './02-haneulso-show.js'
import {show as s3} from './03-dareomjwi-show.js'
import {show as s4} from './04-rerieori-show.js'
import {show as s5} from './05-ospaggi-show.js'
import {show as s6} from './06-pgone-show.js'
import {show as s7} from './07-kinopio-show.js'
import {show as s8} from './08-jeongigaori-show.js'
import {show as s9} from './09-maekdungi-show.js'
import {show as s10} from './10-bulldog-show.js'
import {show as s11} from './11-mahoraga-show.js'
import {show as s12} from './12-goindol-show.js'

export const shows=[null,s1,s2,s3,s4,s5,s6,s7,s8,s9,s10,s11,s12]
// What typeset() in arena-brushes.js has to know before somebody shows his moves.
export const wordsOf=id=>[roster[id-1].name,...movesOf(id).map(skill=>skill.name),shows[id].words||'']
