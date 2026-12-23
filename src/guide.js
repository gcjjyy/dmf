// What the skill guide, the practice screen and the lobby say about a fighter.
// The sentences give advice. Every number and every yes or no comes from
// arsenal.js or from playing the move in demo.js. tests/guide.mjs proves the
// claims inside the sentences, so a new balance fails there and not here.
//
// Three words stand for distances, the glossary explains them: 붙어서 is chest
// to chest, 가까이에서 within the reach of a jab, 시작 거리 where a match begins.
// Advice without one of them holds wherever the attack in question arrives.
//
// row   what demo.js plays for an entry, see `search` there. Its numbers are
//       measured when somebody reads them.
import {strikes,skills,traits,clips,scaling,grab,justWindow,cooldownFrames} from './arsenal.js'
import {commands} from './controls.js'
import {roster} from './roster.js'
import {techniques} from './techniques.js'
import {keysOf,stepsOf,attackOf,plan,search,range,blow,startup,pace,counterGain,start,yardstick} from './demo.js'

export const levels={high:'상단',mid:'중단',low:'하단',over:'내리찍기',throw:'잡기'}

const copy=[null,{
  summary:'모든 능력이 가운데라 처음 고르기 좋다. 잽으로 거리를 재다가, 상대가 크게 헛치는 순간 부팅 러시로 파고든다.',
  use:['상대의 하이킥을 앉아서 흘린 순간 누른다. 막혔다면 앞차기를 이어서 밀어낸다.',{way:'duck',attack:'high',answer:'special'}],
  counter:['두 번째 주먹을 막아도 앞차기가 더 나올 수 있다. 앞차기가 나오는지 보고, 나오지 않으면 바로 스트레이트로 되받는다. 뛰면 공중에서 맞으니 땅에서 막는다.',{way:'stand',answer:'cross',wait:4}],
  forms:[['막힌 뒤 앞차기',{steps:['special','front']},'주먹이 닿으면 앞차기로 잇는다. 막힌 뒤에 생기는 큰 빈틈을 메운다.']],
  picks:{string:'같은 버튼만 세 번 누르면 된다. 뒤에 전용기를 이으면 첫 콤보가 완성된다.',
    front:'걸어 들어오는 상대에게는 이것이 답이다. 시작 거리 안으로 들어서는 순간 누르고, 맞으면 부팅 러시로 잇는다.',
    antiair:'시작 거리쯤에서 뛰어드는 상대에게는 이것이 답이다. 가장 높이 떴을 때 누르면 맞지 않고 떨어뜨린다.'},
  combos:[['잽 연타에 부팅 러시','jab jab jab special'],['부팅 러시 뒤 앞차기','cross hook special front'],['뛰어들어 여섯 번','airkick cross hook high special']],
  guard:'가까이에서 하이킥을 막으면 상대가 발을 거두기 전에 스트레이트가 들어간다.'
},{
  summary:'걸음이 가장 느린 대신 튼튼하고, 때릴 때마다 상대를 누구보다 멀리 밀어낸다. 한 걸음씩 구석으로 몰아넣고 훅과 잡기를 섞는다.',
  use:['상대가 주먹을 뻗는 순간 들이받는다. 어깨 갑옷이 한 방을 받아 내지만, 상대의 전용기는 버티지 못한다.','armor'],
  counter:['때려도 멈추지 않으니 맞서지 말고 막는다. 막고 나면 느린 하이킥까지 들어간다.',{way:'stand',answer:'high'}],
  picks:{front:'열두 명 가운데 상대를 가장 멀리 밀어내는 앞차기다. 구석으로 몰 때 쓴다.',
    throw:'잡는 거리가 Mahoraga 다음으로 길다. 구석에서 막기만 하는 상대를 잡는다.'},
  combos:[['훅에서 들이받기','hook special'],['다리부터 치고 들이받기','lowkick hook special'],['넘어뜨리고 한 번 더','cross hook high special']],
  guard:'막아도 체력이 깎이지 않고, 여러 번 막아도 거의 제자리에서 버틴다.'
},{
  summary:'걸음이 빠르고, 짧은 공격을 누구보다 여러 번 잇는다. 박자를 바꿔 상대의 가드를 흔든다.',
  use:['열두 전용기 가운데 가장 빨리 나간다. 붙어서 하이킥을 막은 직후처럼 짧은 틈에도 들어간다.',{way:'stand',attack:'high',answer:'special'}],
  counter:['발차기까지 세 번을 모두 막고, 대시로 다시 붙어 잡는다. 마지막 발차기는 늦게 나올 수도 있으니 끝까지 가드를 풀지 않는다.',{way:'stand',answer:['dash','throw']}],
  forms:[['마지막 발차기 늦추기','late','버튼을 떼지 않고 계속 누른다. 가까이에서 가드를 풀고 발차기로 반격하려는 상대가 맞는다.']],
  picks:{lowkick:'서서 막는 상대의 다리를 친다. 앙코르로 이으면 순식간에 네 번을 맞힌다.',
    string:['두 번만 치고 앙코르로 바꿔도 이어진다. 끝까지 칠지 바꿀지 그때그때 고른다.','jab jab special']},
  combos:[['스트레이트에 앙코르','cross special'],['아래에서 시작해 여섯 번','body lowkick front special'],['뛰어들어 일곱 번','airkick jab cross front special']],
  guard:'가까이에서 어퍼컷을 막으면 앙코르가 세 번 모두 들어간다.'
},{
  summary:'발차기가 길지만 맷집이 약하다. 상대가 걸어 들어오면 앞차기를 먼저 내밀고, 맞으면 홍옥의 쐐기로 잇는다.',
  use:['시작 거리에서 살짝 다가가, 발끝이 겨우 닿을 때 찌른다. 발끝에 맞은 상대는 떠오르고, 바로 하이킥을 이으면 한 번 더 맞는다. 상대도 레리어리면 하이킥이 빗나간다.',['special','high']],
  counter:['한 걸음 안으로 들어가면 발끝에 맞지 않아 추가타가 없다. 가까이에서 막고 앞차기로 되받는다.',{way:'stand',answer:'front'}],
  forms:[['붙어서 맞혔을 때','special','너무 가까우면 상대가 덜 아프고 하이킥도 이어지지 않는다. 한 걸음 물러나서 쓴다.']],
  picks:{lowkick:'열두 명 가운데 가장 멀리 닿는 로우킥이다. 서서 막는 상대를 멀리서 때린다.',
    high:['발끝에 맞아 떠오른 상대에게 잇는다. 앉으면 빗나가니, 먼저 쓸 때는 로우킥을 보여 준 뒤에 쓴다.','special high']},
  combos:[['발로만 세 번','lowkick front high'],['띄워서 찌르기','cross hook upper special'],['뛰어들어 발로만 네 번','airkick lowkick front special']],
  guard:'가까이에서 다리 걸기를 앉아서 막으면 긴 로우킥으로 되받는다.'
},{
  summary:'맷집이 약해서 오래 맞서면 손해다. 빠른 대시로 들어가 때리고, 백스텝으로 빠져나온다.',
  use:['상대가 스트레이트나 훅을 뻗을 때 쓴다. 몸을 뒤로 빼서 흘리고, 그대로 파고들어 훅을 꽂는다. 잽은 빨라서 보고 흘릴 수 없다.','evade'],
  counter:['뒤로 빠지는 것을 보고 손을 뻗으면 맞는다. 제자리에서 막고 앞차기로 되받는다.',{way:'stand',answer:'front'}],
  picks:{back:'맞지 않는 시간이 가장 긴 백스텝이다. 잽이 막혀도 바로 물러나면 상대의 기본기가 닿지 않는다.',
    upper:['떠오른 상대에게 사뿐 한 걸음이 이어진다. 붙어서 하이킥을 막은 직후나 상대가 뛰어들 때 쓴다.','upper special']},
  combos:[['어퍼컷부터 두 번','upper special'],['훅에서 한 걸음 더','cross hook special'],['뛰어들어 다섯 번','airkick cross hook upper special']],
  guard:'가드가 빨리 풀리니, 붙어서 앞차기를 막으면 스트레이트까지 들어간다.'
},{
  summary:'걸음은 느리지만 하이킥이 가장 멀리 닿는다. 쫓아가지 말고, 상대가 들어올 자리에 먼저 공격을 내민다.',
  use:['시작 거리보다 멀리서 상대가 걸어 들어오면, 시작 거리에 닿을 때쯤 누른다. 준비가 가장 길어서, 붙은 상대에게 쓰면 잽에 끊긴다.','approach'],
  counter:['빛이 모이면 상대 쪽으로 뛰면서 앞차기를 함께 누른다. 충격파를 넘어 그대로 찬다. 붙어 있다면 잽으로 끊는다.',{way:'vault'}],
  picks:{front:'상대가 걸어서 시작 거리 안으로 들어서면 먼저 내민다. 상대의 거의 모든 기본기보다 먼저 닿는다.',
    high:'열두 명 가운데 가장 멀리 닿는 하이킥이다. 앞차기가 맞으면 이것으로 잇는다.',
    upper:['떠오른 상대에게 금잔의 울림이 이어진다. 붙은 상대를 떼어 내고, 뛰어드는 상대를 떨어뜨린다.','upper special']},
  combos:[['긴 발차기 두 번','front high'],['띄워서 충격파','upper special'],['뛰어들어 네 번','airkick cross upper special']],
  guard:'막아도 체력이 깎이지 않고 덜 밀려서, 가까이에서 하이킥을 막으면 바로 스트레이트가 닿는다.'
},{
  summary:'팔다리가 가장 짧은 대신 가장 빨리 걷고 가장 멀리 뛴다. 뛰어들어 짧게 때리고, 되맞기 전에 빠진다.',
  use:['앉아서 막는 상대의 머리 위로 발을 내리꽂는다. 막혔다면 착지할 때 ↑를 눌러 바로 다시 뛴다.','special'],
  counter:['앉으면 맞으니 서서 막는다. 다시 뛰어오르면 바로 되받지 말고, 가장 높이 떴을 때 어퍼컷으로 떨어뜨린다.',
    {way:'stand',answer:'upper',wait:20,next:['jump','airkick']}],
  forms:[['착지하며 다시 뛰기','again','막힌 뒤 착지할 때 ↑를 누르고, 내려오면서 앞차기를 누른다. 바로 발차기나 잡기로 되받으려던 상대가 맞는다.']],
  picks:{airkick:'짧은 팔다리 대신 이것으로 멀리서 들어간다. 내려오면서 맞히면 땅에서 콤보로 잇는다.',
    dash:'남들보다 멀리 나가는 대시다. 짧은 팔을 대시로 메운다.'},
  combos:[['뛰어들어 세 번','airkick cross front'],['통통 스텝으로 마무리','cross front special'],['뛰어들어 띄우고 내리찍기','airkick cross upper special']],
  own:{front:'맞든 막히든 상대를 밀어내 거리를 벌린다. 다리가 짧으니 상대가 시작 거리보다 한 걸음 더 들어왔을 때 내민다.'},
  guard:'팔이 짧아 되받기 어렵지만, 어퍼컷을 막았을 때는 앞차기가 확실히 들어간다.'
},{
  summary:'열두 명 가운데 혼자 아주 멀리서 때릴 수 있다. 멀면 길게 눌러 전기를 쏘고, 붙으면 짧게 눌러 손바닥으로 밀어낸다.',
  use:['상대가 걸어 들어오면 길게 눌러 전기로 맞힌다. 이미 붙었다면 버튼을 바로 놓아 더 빠른 손바닥을 낸다.','approach'],
  counter:['전기가 모이면 뛰어넘는다. 뛰면서 앞차기를 함께 누르면 3m 떨어진 곳에서도 그대로 찬다. 더 멀면 되받을 수 없으니 막으면서 다가간다.',{way:'vault'}],
  forms:[['짧은 찌릿 장풍','quick','버튼을 바로 놓으면 손바닥이 나간다. 전기보다 빨리 닿고 콤보의 마무리로도 이어진다.']],
  picks:{hook:['앉은 상대도 맞고, 맞으면 짧게 눌러 내는 손바닥으로 이어진다.','hook special'],
    upper:['상대를 띄운 다음 전기를 길게 모아도 늦지 않다. 붙은 상대도 뛰어든 상대도 멀리 날려 보낸다.','upper special+']},
  combos:[['손바닥으로 마무리','cross hook special'],['띄워서 전기','hook upper special+'],['뛰어들어 다섯 번','airkick cross hook upper special+']],
  guard:'막아도 체력이 깎이지 않으니, 전기를 쏠 거리가 날 때까지 서두르지 않고 버틴다.'
},{
  summary:'다리 걸기가 가장 아프다. 낮은 공격으로 상대를 앉게 만든 다음, 앉아서 막는 상대를 잡는다.',
  use:['가까이에서 상대가 하이킥이나 잽을 내면, 그 밑으로 파고들어 다리를 걸어 넘어뜨린다. 상대가 앉기 시작하면 잡기로 바꾼다.','under'],
  counter:['서서 막으면 다리를 맞고, 앉아서 막으면 잡힐 수 있다. 제자리에서 뛰면서 앞차기를 함께 누르면 둘 다 피하고 찬다.',{way:'spring'}],
  forms:[['도중에 잡기로 바꾸기',{steps:['special','throw'],hold:['down','guard']},'몸을 낮춘 사이에 잡기를 누른다. 앉아서 막던 상대가 그대로 잡힌다.']],
  picks:{sweep:'열두 명 가운데 가장 아픈 다리 걸기다. 서서 막는 상대를 넘어뜨린다.',
    throw:'다리를 지키려고 앉은 상대에게 쓴다. 앉아서 막아도 잡힌다.'},
  combos:[['하단만 두 번','lowkick sweep'],['앉은 채로 시작해 네 번','body lowkick hook special'],['뛰어들어 위에서 아래로','airkick lowkick hook special']],
  guard:'막아도 체력이 깎이지 않고, 가까이에서 다리 걸기를 앉아서 막으면 앞차기가 들어간다.'
},{
  summary:'막은 뒤에 남들보다 빨리 움직이고, 전용기로 상대의 공격을 쳐낸다. 먼저 들어가기보다 상대의 공격을 기다렸다가 되갚는다.',
  use:['맞기 직전에 누르면 공격을 쳐내고 훨씬 아픈 주먹으로 되갚는다. 멀리서 긴 발차기를 쳐내면 주먹이 닿지 않는다. 읽기 어려우면 가드로 막고 잽부터 낸다.','parry'],
  counter:['로우킥과 잡기는 쳐내지 못한다. 막았다면 하이킥까지 들어간다.',{beat:'lowkick'}],
  forms:[['쳐내지 않고 맞히기','special','그냥 맞히면 훨씬 덜 아프다. 상대가 손을 뻗을 때까지 기다린다.']],
  picks:{hook:['붙어서 하이킥을 막으면 바로 들어간다. 맞으면 어퍼컷을 지나 전용기까지 이어진다.','hook upper special'],
    front:'주먹을 쓰는 캐릭터지만 앞차기가 아주 멀리 닿는다. 상대가 걸어서 시작 거리 안으로 들어서면 먼저 내민다.'},
  combos:[['잽 연타에 어퍼컷','jab jab jab upper'],['주먹으로만 네 번','cross hook upper special'],['뛰어들어 주먹만 다섯 번','airpunch cross hook upper special']],
  guard:'저스트 가드로 인정되는 시간이 가장 길고, 훅을 막고도 잽이 먼저 나간다.'
},{
  summary:'잡는 거리가 가장 길고, 던지기가 하이킥보다 아프다. 긴 팔로 상대를 막게 만든 뒤, 막고 있는 상대를 잡는다.',
  use:['가만히 막고 있는 상대에게 쓴다. 가드를 무시하고 등 뒤로 넘기므로 구석에 몰렸을 때 자리를 바꾸기에도 좋다.','special'],
  counter:['서서 막아도 앉아서 막아도 잡히고, 잡히면 풀 수 없다. 상대가 두 팔을 뒤로 빼면 바로 제자리에서 뛰면서 앞차기를 함께 누른다.',{way:'spring'}],
  forms:[['구석에서 자리 바꾸기','corner','벽을 등지고 있을 때 쓴다. 넘긴 상대가 거꾸로 구석에 갇힌다.']],
  picks:{throw:'가장 멀리서 잡아 하이킥보다 아프게 던진다. 막기만 하는 상대에게 먼저 보여 줄 기술이다.',
    cross:['두 번째로 긴 스트레이트다. 붙어서 맞히면 훅을 지나 똬리 뒤집기까지 이어진다.','cross hook special']},
  combos:[['훅에서 잡아 넘기기','hook special'],['스트레이트에서 잡아 넘기기','cross hook special'],['뛰어들어 다섯 번','airkick cross hook special']],
  guard:'붙어서 훅을 막으면 긴 팔로 바로 상대를 잡을 수 있다.'
},{
  summary:'주먹이 가장 멀리 닿고, 막아도 잘 밀리지 않는다. 걸음이 느리니 쫓지 말고, 걸어 들어오면 앞차기로, 뛰어들면 어퍼컷으로 받아친다.',
  use:['앉아서 막는 상대의 머리 위로 내리찍는다. 준비하는 동안 맞으면 끊기니 상대가 웅크렸을 때를 노린다.','special'],
  counter:['뛰어오르는 것이 보이면 일어나서 막는다. 그 뒤에는 앞차기가 들어간다.',{way:'stand',answer:'front'}],
  picks:{jab:'열두 명 가운데 가장 멀리 닿는 잽이다. 상대의 잽이 닿지 않는 거리에서 먼저 때린다.',
    upper:['떠오른 상대에게 바위 쪼개기가 이어진다. 뛰어든 상대에게도 어퍼컷과 전용기, 두 번만 눌러도 큰 피해를 준다.','upper special']},
  combos:[['두 번만 누르기','upper special'],['스트레이트에서 바위 쪼개기','cross hook special'],['뛰어들어 바위 쪼개기','airkick hook upper special']],
  guard:'덜 밀리고 팔이 길어서, 남들은 닿지 않는 거리에서도 앞차기를 막고 잽을 넣는다.'
}]

const labels=Object.fromEntries(commands.map(([action,,label])=>[action,label]))
const named={
  string:'잽 연타',throw:'앞으로 던지기',over:'뒤로 던지기',dash:'대시',back:'백스텝',across:'뛰어넘기',
  guard:'서서 막기',low:'앉아 막기',just:'저스트 가드',duck:'숙여 피하기',antiair:'대공 어퍼컷',tech:'잡기 풀기'
}
export const nameOf=id=>named[id]||labels[id]||clips[id].name
export const notes={
  jab:'가장 빠른 타격이다. 상대의 공격을 끊을 때 쓴다.',
  cross:'잽보다 멀리 닿는다. 맞으면 훅이나 앞차기로 잇는다.',
  hook:'짧지만 스트레이트보다 아프다. 맞으면 하이킥으로 잇는다.',
  front:'맞든 막히든 상대를 밀어내 거리를 벌린다. 상대가 걸어서 시작 거리 안으로 들어서면 먼저 내민다.',
  high:'맞으면 넘어진다. 앉은 상대에게는 빗나간다.',
  string:'잽 버튼을 세 번 누르면 잽, 스트레이트, 훅이 이어진다.',
  body:'앉은 채로 내는 빠른 공격이다. 앉은 상대도 맞는다.',
  upper:'상대를 띄운다. 뛰어드는 상대를 떨어뜨릴 때도 쓴다. 막히면 빈틈이 크다.',
  lowkick:'서서 막는 상대의 다리를 때린다.',
  sweep:'서서 막는 상대를 넘어뜨린다. 막히면 빈틈이 크다.',
  airpunch:'앉아서 막는 상대를 때린다. 점프마다 한 번만 나간다.',
  airkick:'앉아서 막는 상대를 때린다. 점프와 함께 눌러도 닿는다. 시작 거리쯤에서 뛰어들어 내려오면서 누르면 콤보로 잇는다.',
  throw:'막고 있는 상대를 잡아 던진다.',
  over:'뒤 방향을 누른 채 잡는다. 등 뒤로 던져 자리를 바꾼다.',
  dash:'앞으로 빠르게 두 번 누른다. 시작 거리에서 한 번 나가면 잽이 닿는다. 나가는 도중에도 공격할 수 있다.',
  back:'뒤로 빠르게 두 번 누른다. 처음 잠깐은 맞지 않는다.',
  across:'붙어서 뛰면 상대를 넘어 등 뒤로 간다. 구석에 몰렸을 때 빠져나오는 길이다.',
  guard:'상단, 중단, 내리찍기를 막는다. 상대가 등 뒤로 넘어와 때려도 막힌다. 하단은 막지 못한다.',
  low:'중단과 하단을 막는다. 내리찍기는 막지 못한다.',
  just:'맞기 직전에 가드를 누른다. 덜 밀리고 훨씬 빨리 풀린다.',
  duck:'상단 공격이 머리 위로 지나간다.',
  antiair:'시작 거리쯤에서 뛰어드는 상대가 가장 높이 떴을 때 누른다. 공중 공격을 맞지 않고 떨어뜨린다. 더 가까이에서 뛰면 서서 막는다.',
  tech:'잡히자마자 잡기를 누르면 빠져나온다.'
}
// One text above all three, on a phone nobody sees another.
const linking='붙어서 시작한다. 뛰어드는 콤보는 시작 거리쯤에서 뛰어 내려오면서 때린다. 공격이 닿는 순간 다음 버튼을 누른다. 헛치면 이어지지 않는다.'
const groups=[
  ['기본기','jab cross hook front high string'],['앉아서','body upper lowkick sweep'],['점프해서','airpunch airkick'],
  ['잡기와 이동','throw over dash back across'],['막기','guard low just duck antiair tech']
]

// Numbers appear when they are read. The panel spreads that over a few frames.
function lazy(object,facts){
  for(const [key,get] of Object.entries(facts))Object.defineProperty(object,key,{get,enumerable:true})
  return object
}
const grounded=row=>!!strikes[row]&&!strikes[row].air
// Somebody struck in the middle of his own attack loses more than the table says.
const countered=(id,row)=>plan(id,row).seen.hits.some(hit=>hit.counter)
const hitting=row=>!!strikes[row]||['string','throw','over','antiair'].includes(row)
// The slow part of reading an entry, in small steps.
export const prepare=(id,row)=>grounded(row)?[]:search(id,row)
function move(id,row,note=notes[row]){
  const toss=row==='throw'||row==='over',level=toss?'throw':strikes[row]?.level||''
  return lazy({id:row,row,keys:stepsOf(id,row).flatMap(keysOf),name:nameOf(row),level,note},{
    damage:()=>grounded(row)?blow(id,row).damage:hitting(row)?plan(id,row).seen.damage:0,
    counter:()=>!grounded(row)&&hitting(row)&&countered(id,row),
    start:()=>toss?grab.first:strikes[row]?startup(id,row):0,
    reach:()=>toss||grounded(row)?range(id,row):0
  })
}
function entry(id,name,row,note){
  const actions=stepsOf(id,row)
  return lazy({id:actions.join(' '),row,name,note,keys:actions.flatMap(keysOf),actions},{
    hits:()=>plan(id,row).seen.hits.length,
    damage:()=>plan(id,row).seen.damage,
    counter:()=>countered(id,row)
  })
}

// What the signature move does to someone who guards or jumps, tried out.
const answers={
  stand:['서서 막기',{low:'하단이라 서서 막으면 다리를 맞는다.',throw:'잡기라 서서 막아도 잡힌다.'},'서서 막을 수 있다.'],
  crouch:['앉아 막기',{over:'위에서 내리찍어서 앉아 막으면 맞는다.',throw:'잡기라 앉아 막아도 잡힌다.'},'앉아서도 막을 수 있다.'],
  jump:['점프로 피하기',{},'제때 뛰면 맞지 않는다.']
}
function signature(id){
  const {forms=[],use,counter}=copy[id],skill=skills[id],tech=techniques[id-1]
  const level=skill.throws?'throw':skill.level||'mid',step=attackOf(id)
  const works=way=>plan(id,{way}).works
  return lazy({
    id:'special',name:tech.name,description:tech.description,keys:keysOf(step),level,
    use:use[0],counter:counter[0],throws:!!skill.throws,cooldown:cooldownFrames/60,
    show:{use:entry(id,tech.name,use[1],use[0]),counter:entry(id,tech.name+' 막는 법',counter[1],counter[0])},
    ways:Object.entries(answers).map(([way,[name,why,fine]])=>lazy(entry(id,name,{way},''),{
      works:()=>works(way),
      note:()=>works(way)?fine:why[level]||'뛰어도 공중에서 맞는다.'
    })),
    forms:forms.map(([name,row,note])=>entry(id,name,row,note))
  },{
    damage:()=>plan(id,'special').seen.hits.map(hit=>hit.amount),
    start:()=>startup(id,step),
    reach:()=>range(id,step),
    stand:()=>works('stand'),crouch:()=>works('crouch'),jump:()=>works('jump')
  })
}

// Everything that sets a body apart, as a difference to the yardstick.
const percent=(value,more,less)=>Math.abs(Math.round((value-1)*100))+'% '+(value>1?more:less)
export const traitText={
  power:v=>'주는 피해 '+percent(v,'많음','적음'),
  tough:v=>'받는 피해 '+percent(v,'많음','적음'),
  punch:v=>'주먹 피해 '+percent(v,'많음','적음'),
  kick:v=>'발차기 피해 '+percent(v,'많음','적음'),
  low:v=>'하단 피해 '+percent(v,'많음','적음'),
  air:v=>'공중 공격 피해 '+percent(v,'많음','적음'),
  wrench:v=>'던지기 피해 '+percent(v,'많음','적음'),
  clutch:v=>'잡는 거리 '+Math.abs(Math.round(v*100))+'cm '+(v>0?'김':'짧음'),
  reel:v=>'상대를 '+percent(v,'더 밀어냄','덜 밀어냄'),
  walk:v=>'걸음 '+percent(v,'빠름','느림'),
  dash:v=>'대시 '+percent(v,'김','짧음'),
  leap:v=>'점프 '+percent(v,'높고 멂','낮고 짧음'),
  step:v=>'때리면서 나아가는 거리 '+percent(v,'김','짧음'),
  safe:v=>'백스텝이 '+v+'프레임 더 안전함',
  chip:()=>'막으면 체력이 깎이지 않음',
  brace:v=>'막을 때 '+percent(v,'더 밀림','덜 밀림'),
  just:v=>'저스트 가드가 '+(v-justWindow)+'프레임 넉넉함',
  quick:v=>'가드가 '+v+'프레임 빨리 풀림'
}
// The fight puts the power of a body behind every blow, so its raw values would
// not agree with the table below. Fists and feet that gain the same share a line.
function differences(id){
  const own=traits[id],{power}=own,fist=power*own.punch,foot=power*own.kick,toss=power*own.wrench
  const even=Math.abs(fist-foot)<.025,rare=share=>share===1?1:foot*share
  const told={...own,
    walk:pace(id)/pace(yardstick),clutch:range(id,'throw')-range(yardstick,'throw'),
    power:even?fist:1,punch:even?1:fist,kick:even?1:foot,low:rare(own.low),air:rare(own.air),
    wrench:even&&Math.abs(toss-fist)<.025?1:toss}
  // A hand's breadth more or less to grab somebody is not worth a line.
  const list=Object.keys(traitText).filter(key=>Math.abs(told[key]-traits[0][key])>=(key==='clutch'?.1:.025)).map(key=>traitText[key](told[key]))
  return list.length?list:['모든 능력 보통']
}

const seconds=ticks=>ticks/60
const share=x=>Math.round(x*100)+'%'
const nth=['','첫','두','세','네','다섯','여섯','일곱','여덟']
const and=name=>name+((name.charCodeAt(name.length-1)-0xac00)%28?'과 ':'와 ')
const order=tier=>Object.keys(strikes).filter(id=>strikes[id].tier===tier&&!strikes[id].air).map(nameOf).reduce((text,name)=>and(text)+name)
export const glossary=()=>[
  [levels.high,'서 있는 높이를 때린다. 앉으면 머리 위로 지나간다.'],
  [levels.mid,'서서 막든 앉아서 막든 막힌다. 막지 않고 앉기만 하면 대개 맞는다.'],
  [levels.low,'다리를 노린다. 앉아서 막아야 한다.'],
  [levels.over,'위에서 내려오는 공격이다. 서서 막아야 하고, 앉아서 막으면 맞는다.'],
  [levels.throw,'가드를 무시한다. 잡힌 쪽이 곧바로 잡기를 누르면 풀린다. 똬리 뒤집기만은 풀 수 없다.'],
  ['전용기','캐릭터마다 하나씩 있는 기술이다. 키보드에서는 Space로 낸다.'],
  ['피해','맞은 상대의 체력 100에서 빠지는 만큼이다. 맷집이 보통인 상대를 기준으로 쟀다.'],
  ['발동','버튼을 누르고 공격이 닿기까지 걸리는 시간이다. 60프레임이 1초다.'],
  ['거리','이만큼 떨어져 있어도 맞는다. 때리면서 나아가는 거리를 더한 값이다.'],
  ['시작 거리','대전이 시작될 때의 거리다. 둘은 '+start+'m 떨어져 있고, 대시 한 번이면 잽이 닿는다.'],
  ['가까이','잽이 닿을 만큼이다. 붙어 있다는 말은 그보다 더 가까운, 몸이 닿을 만큼이다.'],
  ['함께 누르기','점프나 ↓를 공격과 함께 누를 때는 조금 엇갈려도 된다. 점프와 함께 누르면 뛰면서 때리고, ↓와 함께 누르면 앉아서 때린다.'],
  ['콤보','공격이 닿는 순간 더 강한 공격이나 전용기를 누르면 이어진다. 약한 것부터 '+[1,2,3,4].map(order).join(', ')+' 순서다. 발동이 느린 기술은 무거운 공격 뒤에만 이어진다. 잽 다음에 낸 하이킥은 상대가 막을 수 있고, 하이킥이나 다리 걸기로 넘어뜨린 상대에게는 전용기가 대개 닿지 않는다.'],
  ['콤보 보정','이어서 맞힐수록 한 대의 피해가 줄어든다. 두 번째는 '+share(scaling[1])+', '+nth[scaling.length]+' 번째부터는 '+share(scaling.at(-1))+'만 들어간다.'],
  ['견제','상대가 다가오기 전에 긴 공격을 먼저 내미는 것이다. 걸어 들어오는 상대는 앞차기로 세우고, 시작 거리쯤에서 뛰어드는 상대는 어퍼컷으로 떨어뜨린다.'],
  ['대공','뛰어드는 상대를 공중에서 떨어뜨리는 것이다. 어퍼컷은 주먹이 올라가는 동안 공중 공격을 맞지 않는다. 가까이에서 뛴 상대는 머리 위로 지나가니 서서 막는다.'],
  ['카운터','공격하던 상대를 먼저 맞히는 것이다. 피해가 '+share(counterGain()-1)+' 늘고 상대가 더 오래 굳는다.'],
  ['빈틈','공격이 끝나고 다시 움직이기 전까지의 시간이다. 헛치거나 막히면 상대가 이때를 노린다.'],
  ['저스트 가드','맞기 직전 '+justWindow+'프레임 안에 가드를 올리는 것이다. 덜 밀리고 빨리 풀린다.'],
  ['가드 피해','강한 공격은 막아도 체력이 조금 깎인다.'],
  ['쿨타임','전용기를 쓰면 '+seconds(cooldownFrames)+'초 뒤에 다시 쓸 수 있다.'],
  ['능력 차이','이름 아래 적힌 수치는 '+roster[yardstick-1].name+'와 비교한 값이다.']
]

export const guardNote=id=>copy[id].guard
const books=[]
export function guide(id){
  if(books[id])return books[id]
  const {name,style}=roster[id-1],{summary,picks,combos,guard,own={}}=copy[id]
  return books[id]=lazy({
    id,name,style,summary,skill:signature(id),guard:{name:techniques[id-1].guard,note:guard},
    // A sentence about what follows a blow is shown with what follows.
    picks:Object.entries(picks).map(([row,note])=>typeof note==='string'?move(id,row,note):entry(id,nameOf(row),note[1].split(' '),note[0])),
    combos:combos.map(([title,text])=>Object.assign(entry(id,title,text.split(' '),linking),{title})),
    groups:groups.map(([title,list])=>({title,moves:list.split(' ').map(row=>move(id,row,own[row]))}))
  },{traits:()=>differences(id)})
}
