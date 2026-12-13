/* Faraid calculator. Fractions are exact until currency display. See ENGINE_SCOPE below. */
(() => {
  'use strict';
  const HEIRS = [
    ['husband','স্বামী','Husband'],['wife','স্ত্রী','Wife (একাধিক হলে সংখ্যা দিন)'],['son','পুত্র','Son'],['daughter','কন্যা','Daughter'],
    ['father','পিতা','Father'],['mother','মাতা','Mother'],['grandfather','দাদা (পিতামহ)','Paternal grandfather'],
    ['paternalGrandmother','দাদি (পিতামহী)','Paternal grandmother'],['maternalGrandmother','নানি (মাতামহী)','Maternal grandmother'],
    ['fullBrother','সহোদর ভাই','Full brother'],['fullSister','সহোদর বোন','Full sister'],['paternalBrother','বৈমাত্রেয় ভাই','Paternal brother'],['paternalSister','বৈমাত্রেয় বোন','Paternal sister'],
    ['maternalBrother','বৈপিত্রেয় ভাই','Maternal brother'],['maternalSister','বৈপিত্রেয় বোন','Maternal sister'],
    ['sonsSon','পুত্রের পুত্র','Son’s son'],['sonsDaughter','পুত্রের কন্যা','Son’s daughter']
  ];
  const names = Object.fromEntries(HEIRS.map(([k,b,e]) => [k,{bn:b,en:e}]));
  const F = (n,d=1) => ({n:BigInt(n),d:BigInt(d)});
  const gcd=(a,b)=>b===0n?(a<0n?-a:a):gcd(b,a%b);
  const norm=x=>{if(x.d===0n)throw Error('শূন্য হর');let n=x.n,d=x.d;if(d<0n){n=-n;d=-d}const g=gcd(n,d)||1n;return {n:n/g,d:d/g}};
  const add=(a,b)=>norm(F(a.n*b.d+b.n*a.d,a.d*b.d));
  const sub=(a,b)=>norm(F(a.n*b.d-b.n*a.d,a.d*b.d));
  const mul=(a,b)=>norm(F(a.n*b.n,a.d*b.d));
  const div=(a,b)=>norm(F(a.n*b.d,a.d*b.n));
  const cmp=(a,b)=>a.n*b.d-b.n*a.d;
  const str=x=>{x=norm(x);return `${x.n}/${x.d}`};
  const val=x=>Number(x.n)/Number(x.d);
  const ZERO=F(0), ONE=F(1);
  const active=(h,k)=>h[k]||0;
  const totalCount=(h,keys)=>keys.reduce((n,k)=>n+active(h,k),0);
  const descKeys=['son','daughter','sonsSon','sonsDaughter'];

  function validate(input) {
    const h={}; for(const [k] of HEIRS){const raw=input[k]??0;const n=Number(raw);if(!Number.isInteger(n)||n<0)throw Error(`${names[k].bn}: সংখ্যা শূন্য বা ধনাত্মক পূর্ণসংখ্যা হতে হবে।`);h[k]=n;}
    for(const k of ['husband','father','mother','grandfather','paternalGrandmother','maternalGrandmother']) if(h[k]>1)throw Error(`${names[k].bn}: সর্বোচ্চ ১ জন নির্বাচন করা যাবে।`);
    if(h.wife>4)throw Error('স্ত্রীর সংখ্যা ৪ জনের বেশি হতে পারে না।');
    if(h.husband&&h.wife)throw Error('একই হিসাবে স্বামী ও স্ত্রী দুজনই নির্বাচন করা যাবে না।');
    if(totalCount(h,Object.keys(h))===0)throw Error('অন্তত একজন জীবিত ওয়ারিশ নির্বাচন করুন।');
    return h;
  }
  const ENGINE_SCOPE = 'Implements common Hanafi cases for the listed heir categories; does not model multiple ascendant generations, unborn/missing heirs, disputed grandfather-with-siblings settlement, special akdariyya/mushtaraka cases, or madhhab-specific edge cases. Verify uncommon cases with a qualified mufti.';

  function calculate(input) {
    const h=validate(input), blocked=new Set(), reason={}, shares={}, parts={}, alive=k=>h[k]>0;
    const hasDesc=descKeys.some(alive), hasMaleDesc=alive('son')||alive('sonsSon'), femaleDesc=alive('daughter')||alive('sonsDaughter');
    const siblingKeys=['fullBrother','fullSister','paternalBrother','paternalSister','maternalBrother','maternalSister'];
    const siblings=totalCount(h,siblingKeys);
    // Hijab: nearer descendants/ascendants exclude the listed remoter heirs.
    if(alive('father')) blocked.add('grandfather');
    if(alive('mother')) {blocked.add('paternalGrandmother');blocked.add('maternalGrandmother')}
    if(alive('father')) blocked.add('paternalGrandmother');
    if(hasDesc||alive('father')||alive('grandfather')){for(const k of ['maternalBrother','maternalSister'])blocked.add(k)}
    if(hasMaleDesc||alive('father')||alive('grandfather')){for(const k of ['fullBrother','fullSister','paternalBrother','paternalSister'])blocked.add(k)}
    if(alive('son')){blocked.add('sonsSon');blocked.add('sonsDaughter')}
    if(alive('fullBrother')){blocked.add('paternalBrother');blocked.add('paternalSister')}
    if(alive('paternalBrother')) blocked.add('paternalSister');
    if(h.fullSister>=2)blocked.add('paternalSister');
    if(femaleDesc&&alive('fullSister')){blocked.add('paternalBrother');blocked.add('paternalSister')}
    // Two or more daughters take the son's-daughter completion share away absent a lower male descendant.
    if(!hasMaleDesc&&h.daughter>=2) blocked.add('sonsDaughter');
    // A full sister alongside one daughter is residuary with her; daughters otherwise can block paternal sisters.
    if(!hasMaleDesc&&h.daughter>=2&&alive('fullSister')) blocked.add('paternalSister');
    for(const k of blocked) if(alive(k)) reason[k]='নিকটতর ওয়ারিশের কারণে মাহজুব (বঞ্চিত)।';
    const eligible=k=>alive(k)&&!blocked.has(k);
    const put=(k,x,why)=>{if(eligible(k)){shares[k]=add(shares[k]||ZERO,x);(parts[k]??=[]).push({fraction:x,reason:why})}};

    if(eligible('husband')) put('husband',hasDesc?F(1,4):F(1,2),hasDesc?'সন্তান/নিম্নগামী বংশধর থাকায় ১/৪':'সন্তান/নিম্নগামী বংশধর না থাকায় ১/২');
    if(eligible('wife')) put('wife',hasDesc?F(1,8):F(1,4),hasDesc?'সন্তান/নিম্নগামী বংশধর থাকায় ১/৮':'সন্তান/নিম্নগামী বংশধর না থাকায় ১/৪');
    if(eligible('mother')) { const umari=alive('father')&&!hasDesc&&siblings<2&&(alive('husband')||alive('wife'));const spouseShare=alive('husband')?F(1,2):F(1,4);const six=hasDesc||siblings>=2;const share=umari?div(sub(ONE,spouseShare),F(3)):six?F(1,6):F(1,3);put('mother',share,umari?'স্বামী/স্ত্রী ও পিতা-মাতার উমারিয়্যাহ: দাম্পত্য অংশ বাদে অবশিষ্টের ১/৩':six?'সন্তান বা দুই/ততোধিক ভাইবোন থাকায় ১/৬':'সন্তান ও দুই/ততোধিক ভাইবোন না থাকায় ১/৩'); }
    if(eligible('paternalGrandmother')) put('paternalGrandmother',F(1,6),'মাতা অনুপস্থিত থাকায় দাদি ১/৬');
    if(eligible('maternalGrandmother')) put('maternalGrandmother',F(1,6),'মাতা অনুপস্থিত থাকায় নানি ১/৬');
    // Grandmothers share one sixth together where both qualify.
    if(eligible('paternalGrandmother')&&eligible('maternalGrandmother')){shares.paternalGrandmother=F(1,12);shares.maternalGrandmother=F(1,12);parts.paternalGrandmother=[{fraction:F(1,12),reason:'দাদি ও নানি একত্রে ১/৬ ভাগ করেন'}];parts.maternalGrandmother=[{fraction:F(1,12),reason:'দাদি ও নানি একত্রে ১/৬ ভাগ করেন'}]}
    if(eligible('father')&&hasDesc) put('father',F(1,6),'পুত্র/পুত্রের পুত্র থাকায় পিতা ১/৬');
    if(eligible('grandfather')&&hasDesc) put('grandfather',F(1,6),'পুত্র/পুত্রের পুত্র থাকায় দাদা ১/৬');
    if(eligible('daughter')&&!alive('son')) put('daughter',h.daughter===1?F(1,2):F(2,3),h.daughter===1?'এক কন্যা ১/২':'দুই বা ততোধিক কন্যা সম্মিলিতভাবে ২/৩');
    if(eligible('sonsDaughter')&&!hasMaleDesc) {
      if(h.daughter===1)put('sonsDaughter',F(1,6),'এক কন্যার সাথে সম্পূরক হিসেবে পুত্রের কন্যা ১/৬');
      else if(h.daughter===0)put('sonsDaughter',F(1,2),'একজন পুত্রের কন্যা ১/২');
      // Multiple granddaughters receive 2/3 only with no daughters.
      if(h.daughter===0&&h.sonsDaughter>1){shares.sonsDaughter=F(2,3);parts.sonsDaughter=[{fraction:F(2,3),reason:'দুই বা ততোধিক পুত্রের কন্যা সম্মিলিতভাবে ২/৩'}]}
    }
    const maternalN=totalCount(h,['maternalBrother','maternalSister']);
    if(!hasDesc&&!alive('father')&&!alive('grandfather')&&maternalN){const pool=maternalN===1?F(1,6):F(1,3);for(const k of ['maternalBrother','maternalSister'])if(eligible(k))put(k,div(mul(pool,F(h[k])),F(maternalN)),maternalN===1?'এক বৈপিত্রেয় ভাই/বোন ১/৬':'বৈপিত্রেয় ভাইবোন ১/৩ সমানভাবে ভাগ করেন');}
    // Full and paternal sisters may inherit fixed shares when no male sibling makes them residuaries.
    if(!hasDesc&&!alive('father')&&!alive('grandfather')&&!alive('fullBrother')&&eligible('fullSister')){
      put('fullSister',h.fullSister===1?F(1,2):F(2,3),h.fullSister===1?'এক সহোদর বোন ১/２':'দুই বা ততোধিক সহোদর বোন সম্মিলিতভাবে ２/３');
    }
    const fullSisterN=eligible('fullSister')?h.fullSister:0;
    const paternalSistersCanInherit=!alive('fullBrother')&&!alive('fullSister')&&!alive('paternalBrother')&&!hasDesc&&!alive('father')&&!alive('grandfather')&&eligible('paternalSister');
    const paternalSistersComplete=!alive('fullBrother')&&fullSisterN===1&&!hasDesc&&!alive('father')&&!alive('grandfather')&&eligible('paternalSister');
    if(paternalSistersCanInherit)put('paternalSister',h.paternalSister===1?F(1,2):F(2,3),h.paternalSister===1?'এক বৈমাত্রেয় বোন ১/২':'দুই বা ততোধিক বৈমাত্রেয় বোন সম্মিলিতভাবে ২/৩');
    else if(paternalSistersComplete)put('paternalSister',F(1,6),'এক সহোদর বোনের সাথে সম্পূরক হিসেবে বৈমাত্রেয় বোন ১/৬');
    // Daughter with full sister: full sister becomes residuary; full/paternal siblings as residuaries.
    let fixedTotal=Object.values(shares).reduce(add,ZERO), awl=false, radd=false, raddPool=ZERO, residue=cmp(ONE,fixedTotal)>0?sub(ONE,fixedTotal):ZERO;
    const fardTotal=str(fixedTotal), startingResidue=str(residue);
    if(cmp(fixedTotal,ONE)>0){awl=true;for(const k of Object.keys(shares))shares[k]=div(shares[k],fixedTotal);residue=ZERO;}
    else {
      // Residue priority: descendants, father/grandfather, then full/paternal siblings.
      let group=[];
      if(eligible('son'))group=['son','daughter'];
      else if(eligible('sonsSon'))group=['sonsSon','sonsDaughter'];
      else if(eligible('father'))group=['father'];
      else if(eligible('grandfather'))group=['grandfather'];
      else if(eligible('fullBrother'))group=['fullBrother','fullSister'];
      else if(eligible('fullSister')&&femaleDesc)group=['fullSister'];
      else if(eligible('paternalBrother'))group=['paternalBrother','paternalSister'];
      else if(eligible('paternalSister')&&femaleDesc)group=['paternalSister'];
      const units=group.reduce((n,k)=>n+(eligible(k)?h[k]*(k.endsWith('Brother')||k==='son'||k==='sonsSon'?2:1):0),0);
      if(units&&cmp(residue,ZERO)>0){for(const k of group)if(eligible(k)){const isMale=k.endsWith('Brother')||k==='son'||k==='sonsSon';const unit=isMale?2:1;const x=mul(residue,F(h[k]*unit,units));put(k,x,`আসাবা হিসেবে অবশিষ্ট ${str(residue)} অংশ; পুরুষের অংশ নারীর দ্বিগুণ`)}residue=ZERO;}
      else if(cmp(residue,ZERO)>0){
        const spouseKeys=['husband','wife'];
        const eligibleFixed=Object.keys(shares).filter(k=>!spouseKeys.includes(k));
        if(eligibleFixed.length){const pool=eligibleFixed.reduce((s,k)=>add(s,shares[k]),ZERO),unassigned=residue;raddPool=pool;for(const k of eligibleFixed)shares[k]=add(shares[k],mul(unassigned,div(shares[k],pool)));radd=true;residue=ZERO;for(const k of eligibleFixed)parts[k].push({fraction:'radd',reason:'অবশিষ্ট অংশ স্বামী/স্ত্রী বাদে নির্ধারিত অংশীদারদের মধ্যে রদ্দ'});}
      }
    }
    // Map absent/excluded heirs to zero for transparent output.
    const rows=HEIRS.filter(([k])=>alive(k)).map(([k,bn,en])=>({key:k,name:bn,english:en,count:h[k],fraction:shares[k]||ZERO,fractionText:str(shares[k]||ZERO),percent:val(shares[k]||ZERO)*100,amount:val(shares[k]||ZERO)*Number(input.estate||0),blocked:blocked.has(k),reason:blocked.has(k)?reason[k]:(parts[k]||[]).map(p=>p.reason).join(' · ')||'এই নিয়মের অধীনে অংশ প্রাপ্য হয়নি।'}));
    return {heirs:h,rows,shares:Object.fromEntries(Object.entries(shares).map(([k,v])=>[k,str(v)])),awl,radd,fardTotal,startingResidue,raddPool:str(raddPool),residue:str(residue),residueValue:val(residue),total:rows.reduce((s,r)=>s+r.percent,0),engineScope:ENGINE_SCOPE};
  }

  const FIXTURES=[
    {name:'স্বামী + পুত্র',input:{husband:1,son:1},expected:{husband:'1/4',son:'3/4'}},
    {name:'স্ত্রী + পুত্র',input:{wife:1,son:1},expected:{wife:'1/8',son:'7/8'}},
    {name:'স্বামী + এক কন্যা',input:{husband:1,daughter:1},expected:{husband:'1/4',daughter:'3/4'}},
    {name:'স্ত্রী + দুই কন্যা',input:{wife:1,daughter:2},expected:{wife:'1/8',daughter:'7/8'}},
    {name:'পিতা + মাতা + পুত্র',input:{father:1,mother:1,son:1},expected:{father:'1/6',mother:'1/6',son:'2/3'}},
    {name:'স্বামী + মাতা + পিতা (উমারিয়্যাহ)',input:{husband:1,mother:1,father:1},expected:{husband:'1/2',mother:'1/6',father:'1/3'}},
    {name:'স্ত্রী + মাতা + পিতা (উমারিয়্যাহ)',input:{wife:1,mother:1,father:1},expected:{wife:'1/4',mother:'1/4',father:'1/2'}},
    {name:'এক কন্যা + এক পুত্র',input:{daughter:1,son:1},expected:{daughter:'1/3',son:'2/3'}},
    {name:'দুই কন্যা + পিতা',input:{daughter:2,father:1},expected:{daughter:'2/3',father:'1/3'}},
    {name:'স্বামী + মাতা + দুই সহোদর বোন (আওল)',input:{husband:1,mother:1,fullSister:2},expected:{husband:'3/8',mother:'1/8',fullSister:'1/2'}},
    {name:'মাতা + এক বৈপিত্রেয় ভাই',input:{mother:1,maternalBrother:1},expected:{mother:'2/3',maternalBrother:'1/3'}},
    {name:'এক কন্যা + পুত্রের কন্যা (রদ্দ)',input:{daughter:1,sonsDaughter:1},expected:{daughter:'3/4',sonsDaughter:'1/4'}},
    {name:'স্ত্রী + এক কন্যা + পিতা',input:{wife:1,daughter:1,father:1},expected:{wife:'1/8',daughter:'1/2',father:'3/8'}},
    {name:'পিতা দাদা ও সহোদর ভাইকে বঞ্চিত করেন',input:{father:1,grandfather:1,fullBrother:1},expected:{father:'1/1'}},
    {name:'এক সহোদর বোন + এক বৈমাত্রেয় বোন (রদ্দ)',input:{fullSister:1,paternalSister:1},expected:{fullSister:'3/4',paternalSister:'1/4'}},
    {name:'দাদি + নানি (যৌথ ১/৬, রদ্দ)',input:{paternalGrandmother:1,maternalGrandmother:1},expected:{paternalGrandmother:'1/2',maternalGrandmother:'1/2'}},
    {name:'কন্যা + পুত্রের পুত্র',input:{daughter:1,sonsSon:1},expected:{daughter:'1/2',sonsSon:'1/2'}},
    {name:'পুত্রের পুত্র + পুত্রের কন্যা',input:{sonsSon:1,sonsDaughter:1},expected:{sonsSon:'2/3',sonsDaughter:'1/3'}},
    {name:'দুই কন্যা + বৈমাত্রেয় বোন',input:{daughter:2,paternalSister:1},expected:{daughter:'2/3',paternalSister:'1/3'}},
    {name:'দুই কন্যা + সহোদর বোন',input:{daughter:2,fullSister:1},expected:{daughter:'2/3',fullSister:'1/3'}},
    {name:'কন্যা মাতৃ-ভাইকে বঞ্চিত করেন; রদ্দ',input:{daughter:1,maternalBrother:1},expected:{daughter:'1/1'},blocked:['maternalBrother']},
    {name:'কন্যা + মাতা + মাতৃ-ভাই',input:{daughter:1,mother:1,maternalBrother:1},expected:{daughter:'3/4',mother:'1/4'},blocked:['maternalBrother']},
    {name:'পিতা + এক কন্যা: নির্ধারিত ও অবশিষ্ট',input:{father:1,daughter:1},expected:{father:'1/2',daughter:'1/2'}},
    {name:'স্বামী + কন্যা + মাতৃ-ভাই',input:{husband:1,daughter:1,maternalBrother:1},expected:{husband:'1/4',daughter:'3/4'},blocked:['maternalBrother']},
    {name:'মাতা + দুই সহোদর বোন (রদ্দ)',input:{mother:1,fullSister:2},expected:{mother:'1/5',fullSister:'4/5'}}
  ];
  function runFixtures(){const out=FIXTURES.map(t=>{try{const r=calculate({...t.input,estate:120});const actual=Object.fromEntries(Object.entries(r.shares).filter(([,v])=>v!=='0/1'));const blocked=r.rows.filter(x=>x.blocked).map(x=>x.key).sort();const expectedBlocked=(t.blocked||[]).slice().sort();const ok=Object.keys(t.expected).length===Object.keys(actual).length&&Object.entries(t.expected).every(([k,v])=>actual[k]===v)&&(!t.blocked||JSON.stringify(blocked)===JSON.stringify(expectedBlocked));return {name:t.name,ok,expected:t.expected,actual,expectedBlocked,blocked}}catch(e){return{name:t.name,ok:false,error:e.message}}});return {passed:out.filter(x=>x.ok).length,total:out.length,results:out}}

  const $=s=>document.querySelector(s), inputs=$('#heirInputs');
  let lastCalculation=null, heirNames={}, lastSavedCalculation=null;
  HEIRS.forEach(([key,bn,en])=>{const wrap=document.createElement('div');wrap.className='heir-card';wrap.dataset.heir=key;wrap.innerHTML=`<div class="heir-card-top"><span><strong>${bn}</strong><small>${en}</small></span><span class="stepper"><button type="button" data-step="-1" aria-label="${bn} কমান">−</button><input type="number" inputmode="numeric" min="0" step="1" value="0" name="${key}" aria-label="${bn} সংখ্যা"><button type="button" data-step="1" aria-label="${bn} বাড়ান">＋</button></span></div><div class="heir-person-names" data-names-for="${key}"></div>`;inputs.append(wrap)});
  function renderHeirNameInputs(){for(const [key] of HEIRS){const count=Math.max(0,Number(inputs.querySelector(`[name="${key}"]`)?.value)||0),box=inputs.querySelector(`[data-names-for="${key}"]`);if(!box)return;const next=Array.from({length:count},(_,i)=>heirNames[key]?.[i]||'');if(box.childElementCount===count&&[...box.querySelectorAll('input')].every((el,i)=>el.value===next[i]))continue;box.innerHTML=next.map((value,i)=>`<label><span>${escapeHtml(names[key].bn)} ${bnMoney(i+1)} জনের নাম</span><input type="text" maxlength="100" data-heir-name="${key}" data-person-index="${i}" value="${escapeHtml(value)}" placeholder="নাম লিখুন (ঐচ্ছিক)" autocomplete="off"></label>`).join('');}}
  inputs.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(!b)return;const i=b.parentElement.querySelector('input');i.value=Math.max(0,Number(i.value)+Number(b.dataset.step));i.dispatchEvent(new Event('input',{bubbles:true}));renderHeirNameInputs()});
  inputs.addEventListener('change',e=>{if(e.target.matches('.stepper input'))renderHeirNameInputs();if(e.target.matches('[data-heir-name]')){const k=e.target.dataset.heirName,n=Number(e.target.dataset.personIndex);heirNames[k]??=[];heirNames[k][n]=e.target.value.trim()}});
  function collect(){const o={estate:$('#estate').value};inputs.querySelectorAll('.stepper input').forEach(i=>o[i.name]=i.value);o.heirNames=structuredClone(heirNames);return o;}
  const bnMoney=n=>new Intl.NumberFormat('bn-BD',{maximumFractionDigits:2}).format(n);
  const storedSigners=()=>{try{const value=JSON.parse(localStorage.getItem('af-app-signers')||'null');return Array.isArray(value)?value.filter(x=>typeof x==='string'&&x.trim()):null}catch{return null}};
  let signerList=storedSigners()||['মুফতি আব্দুল্লাহ আল মুয়াফি'];
  const listedNames=key=>(heirNames[key]||[]).map(x=>String(x||'').trim()).filter(Boolean);
  function renderDashboard(value=lastSavedCalculation){
    lastSavedCalculation=value?.inputs?value:null;
    $('#dashboardSigners').textContent=`${bnMoney(signerList.length)} জন`;
    const estate=value?.inputs?Number(value.inputs.estate)||0:0;
    const heirs=value?.inputs?HEIRS.reduce((sum,[key])=>sum+(Number(value.inputs[key])||0),0):0;
    $('#dashboardEstate').textContent=estate?`৳ ${bnMoney(estate)}`:'এখনও হিসাব নেই';
    $('#dashboardHeirs').textContent=value?.inputs?`${bnMoney(heirs)} জন`:'—';
    const recent=$('#latestCalculation');
    if(!value?.inputs){recent.innerHTML='<div class="dashboard-empty-icon" aria-hidden="true">⌗</div><p>এখনও কোনো হিসাব সংরক্ষণ করা হয়নি।</p><small>প্রথম হিসাবটি তৈরি করলে এখানে তার সারাংশ দেখাবে।</small>';return}
    const date=value.savedAt?new Intl.DateTimeFormat('bn-BD',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value.savedAt)):'এই ডিভাইসে সংরক্ষিত';
    const shares=(value.result?.rows||[]).filter(row=>!row.blocked&&row.percent>0).length;
    recent.innerHTML=`<div class="latest-calc-row"><span class="latest-calc-icon" aria-hidden="true">৳</span><div class="latest-calc-copy"><strong>৳ ${bnMoney(estate)}</strong><span>${bnMoney(heirs)} জন ওয়ারিশ · ${bnMoney(shares)}টি অংশ</span><small>${date}</small></div><button type="button" class="latest-open-button" data-go-page="calculator">হিসাব খুলুন <span aria-hidden="true">→</span></button></div>`;
    recent.querySelector('[data-go-page]').addEventListener('click',()=>showPage('calculator'));
  }
  function renderSigners(){const box=$('#signersList');if(!box)return;box.innerHTML=signerList.length?signerList.map((name,i)=>`<div class="signer-item"><span>${escapeHtml(name)}</span><button class="text-button" type="button" data-remove-signer="${i}" aria-label="${escapeHtml(name)} বাদ দিন">বাদ দিন</button></div>`).join(''):'<p class="muted">কোনো মুফতির নাম যোগ করা হয়নি।</p>'}
  function renderResult(r,estate){
    lastCalculation={r,estate};const box=$('#results'),activeRows=r.rows,weighted=activeRows.filter(x=>!x.blocked&&x.percent>0),data=window.sirajiData;
    const dalil=weighted.length?weighted.map(row=>{const rules=applicableDalil(row,r,data);const quotes=rules.map(d=>`<blockquote><b>${escapeHtml(d.title||'')}</b><span class="arabic">${escapeHtml(d.arabic||'')}</span></blockquote>`).join('');return `<li><b>${row.name} — ${row.fractionText}</b><br>${escapeHtml(row.reason)}${quotes||'<blockquote>এই অবস্থার জন্য নথিতে দলিল পাওয়া যায়নি।</blockquote>'}</li>`}).join(''):'<li>এই ওয়ারিশ তালিকার জন্য প্রদর্শনযোগ্য অংশ নেই।</li>';
    const rows=activeRows.map((x,i)=>`<tr class="${x.blocked?'blocked':''}"><td>${i+1}</td><td>${x.name}<small>${x.english} · ${x.count} জন</small>${listedNames(x.key).length?`<small class="listed-heir-names">নাম: ${listedNames(x.key).map(escapeHtml).join('، ')}</small>`:''}</td><td>${x.blocked?'—':`৳ ${bnMoney(x.amount)}`}</td><td>${x.blocked?'—':`${bnMoney(x.percent)}%`}<small>${x.blocked?'বঞ্চিত':x.fractionText}</small></td></tr>`).join('');
    const premium=localStorage.getItem('premium-demo')==='true';const premiumPanel=premium?`<section class="premium-panel"><h3>বিস্তারিত হিসাব</h3><p><b>আওল:</b> ${r.awl?`নির্ধারিত অংশের যোগফল ${r.fardTotal}; প্রত্যেক অংশ একই অনুপাতে কমেছে।`:'এই হিসাবে প্রযোজ্য হয়নি।'}</p><p><b>রদ্দ:</b> ${r.radd?`বণ্টনের আগে অবশিষ্ট ${r.startingResidue}; যোগ্য অংশীদারদের প্রাথমিক অংশের যোগফল ${r.raddPool} অনুপাতে ফেরত গেছে।`:'এই হিসাবে প্রযোজ্য হয়নি।'}</p><p><b>অবণ্টিত অবশিষ্ট:</b> ${r.residueValue?`${bnMoney(r.residueValue*Number(estate))} ৳ (${r.residue})`:'নেই'}</p><p><b>মাযহাব তুলনা:</b> এই ইঞ্জিন শুধু হানাফি হিসাব দেয়; অন্য মাযহাবের অংশ এই ডেমোতে গণনা করা হয় না।</p><button class="secondary-button full-report-button" id="fullReportBtn">PDF সংরক্ষণ / প্রিন্ট</button></section>`:'';
    box.innerHTML=`<div class="result-title"><div><p class="eyebrow">হিসাবের ফল</p><h2>সম্পদ বণ্টন</h2></div><button class="secondary-button print-button" id="printBtn">PDF ডাউনলোড / প্রিন্ট</button></div><p class="result-summary">মোট বণ্টনযোগ্য সম্পদ <strong>৳ ${bnMoney(Number(estate))}</strong></p><div class="table-scroll"><table class="result-table"><thead><tr><th>ক্রম</th><th>ওয়ারিশগণ</th><th>সম্পদ</th><th>শতাংশ</th></tr></thead><tbody>${rows}<tr class="total-row"><td colspan="2">মোট বণ্টিত</td><td>৳ ${bnMoney(activeRows.reduce((s,x)=>s+(x.blocked?0:x.amount),0))}</td><td>${bnMoney(weighted.reduce((s,x)=>s+x.percent,0))}%</td></tr></tbody></table></div>${r.residueValue>0?`<p class="residue-summary">অবশিষ্ট: ৳ ${bnMoney(r.residueValue*Number(estate))} <span>(${r.residue})</span></p>`:''}${premiumPanel}<details class="proof-details" open><summary>শরয়ী দলিলসমূহ</summary><ol>${dalil}</ol></details><div id="printReport" class="print-report">${printReport(r,estate)}</div>`;
    box.hidden=false;$('#printBtn').addEventListener('click',openPrint);if(premium)$('#fullReportBtn').addEventListener('click',openPrint);
  }  const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function applicableDalil(row,r,data){
    const h=r.heirs,desc=['son','daughter','sonsSon','sonsDaughter'].some(k=>h[k]>0),maleDesc=h.son>0||h.sonsSon>0,siblingCount=['fullBrother','fullSister','paternalBrother','paternalSister','maternalBrother','maternalSister'].reduce((a,k)=>a+h[k],0),maternalCount=h.maternalBrother+h.maternalSister, femaleDesc=h.daughter>0||h.sonsDaughter>0;
    let conditions=[];const k=row.key;
    if(row.blocked){
      if(k==='grandfather')conditions=['grandfather.blocked-by-father'];
      else if(k==='paternalGrandmother'||k==='maternalGrandmother')conditions=['grandmother.blocked'];
      else if(k==='sonsDaughter')conditions=[h.son>0?'sonsDaughter.blocked-by-son':'sonsDaughter.blocked-by-daughters'];
      else if(k==='maternalBrother'||k==='maternalSister')conditions=['maternal.blocked'];
      else if(k==='fullBrother'||k==='fullSister')conditions=['fullSibling.blocked'];
      else if(k==='paternalSister'&&h.fullSister>=2)conditions=['paternalSister.blocked-by-full-sisters'];
      else if(k==='paternalBrother'||k==='paternalSister')conditions=['paternalSibling.blocked'];
    }else if(k==='husband')conditions=[desc?'husband.with-descendant':'husband.no-descendant'];
    else if(k==='wife')conditions=[desc?'wife.with-descendant':'wife.no-descendant'];
    else if(k==='father')conditions=[maleDesc?'father.fixed-male-descendant':desc?'father.asabah-female-descendant':'father.asabah'];
    else if(k==='grandfather')conditions=[maleDesc?'grandfather.fixed-male-descendant':desc?'grandfather.asabah-female-descendant':'grandfather.asabah'];
    else if(k==='maternalBrother'||k==='maternalSister')conditions=[maternalCount===1?'maternal.one-sixth':'maternal.one-third'];
    else if(k==='daughter')conditions=[h.son?'daughter.with-son':h.daughter===1?'daughter.one':'daughter.multiple'];
    else if(k==='son')conditions=[h.daughter?'daughter.with-son':'father.asabah'];
    else if(k==='sonsDaughter')conditions=[h.sonsSon?'sonsDaughter.with-grandson':h.daughter===1?'sonsDaughter.with-daughter':h.sonsDaughter===1?'sonsDaughter.one':'sonsDaughter.multiple'];
    else if(k==='sonsSon')conditions=[h.sonsDaughter?'sonsDaughter.with-grandson':'father.asabah'];
    else if(k==='mother')conditions=[row.reason.includes('উমারিয়্যাহ')?'mother.third-of-remainder':desc||siblingCount>=2?'mother.one-sixth':'mother.one-third'];
    else if(k==='paternalGrandmother'||k==='maternalGrandmother')conditions=['grandmother.one-sixth'];
    else if(k==='fullBrother')conditions=[h.fullSister?'fullSibling.with-brother':'father.asabah'];
    else if(k==='fullSister')conditions=[h.fullBrother?'fullSibling.with-brother':femaleDesc?'fullSibling.asabah-with-female-descendant':h.fullSister===1?'fullSister.one':'fullSister.multiple'];
    else if(k==='paternalBrother')conditions=[h.paternalSister?'paternalSibling.with-brother':'father.asabah'];
    else if(k==='paternalSister')conditions=[h.paternalBrother?'paternalSibling.with-brother':femaleDesc?'paternalSister.asabah-with-female-descendant':h.fullSister===1?'paternalSister.with-full-sister':h.paternalSister===1?'paternalSister.one':'paternalSister.multiple'];
    const all=data?.heirs||[];return all.filter(d=>(d.keys||[d.key]).includes(k)&&conditions.includes(d.condition));
  }

  function printReport(r,estate){
    const people=r.rows.filter(x=>!x.blocked&&x.percent>0);
    const table=r.rows.map(x=>{const personNames=listedNames(x.key);const names=personNames.length?`<small class="report-heir-names">নাম: ${personNames.map(escapeHtml).join('، ')}</small>`:'';return `<tr class="${x.blocked?'report-blocked':''}"><td><strong>${escapeHtml(x.name)} · ${bnMoney(x.count)} জন</strong>${names}</td><td>${x.blocked?'—':escapeHtml(x.fractionText)}</td><td>${x.blocked?'বঞ্চিত':`${bnMoney(x.percent)}%`}</td><td>${x.blocked?'—':'৳ '+bnMoney(x.amount)}</td></tr>`}).join('');
    const proofGroups=new Map();
    people.forEach(x=>applicableDalil(x,r,window.sirajiData).forEach(d=>{const key=[d.title||'',d.arabic||'',d.sourceRow||''].join('|');if(!proofGroups.has(key))proofGroups.set(key,{d,heirs:[]});proofGroups.get(key).heirs.push(`${x.name} ${x.fractionText}`)}));
    const dalil=[...proofGroups.values()].map(({d,heirs})=>`<li><strong>${escapeHtml(heirs.join(' · '))}</strong><span class="dalil-title">${escapeHtml(d.title||'')}</span><span class="arabic" lang="ar" dir="rtl">${escapeHtml(d.arabic||'')}</span><small>${escapeHtml(d.chapter||'সিরাজী দলিল')} ${d.sourceRow?`· দলিল ${escapeHtml(d.sourceRow)}`:''}</small></li>`).join('');
    const signatures=signerList.map(name=>`<article class="signature-card"><div class="signature-space" aria-hidden="true"></div><strong>${escapeHtml(name)}</strong></article>`).join('');
    return `<div class="report-bismillah arabic" lang="ar" dir="rtl">بسم الله الرحمن الرحيم</div><header class="print-head"><img class="report-logo" src="icons/logo-bg.jpg" alt="আল মুয়াফি"><strong>AF-App · আল মুয়াফি</strong></header><section class="report-deceased"><strong>মৃত ব্যক্তির নাম:</strong><span aria-hidden="true"></span></section><section class="report-total"><span>বণ্টনযোগ্য সম্পদ</span><strong>৳ ${bnMoney(Number(estate))}</strong></section><table class="print-table"><thead><tr><th>ওয়ারিশ ও নাম</th><th>অংশ</th><th>শতাংশ</th><th>প্রাপ্য টাকা</th></tr></thead><tbody>${table}<tr class="total-row"><td colspan="3">সর্বমোট বণ্টন</td><td>৳ ${bnMoney(r.rows.reduce((s,x)=>s+(x.blocked?0:x.amount),0))}</td></tr></tbody></table>${r.residueValue>0?`<p class="report-residue">অবণ্টিত অবশিষ্ট: ৳ ${bnMoney(r.residueValue*Number(estate))}</p>`:''}<section class="report-proof"><h2 class="dalil-heading">প্রযোজ্য দলিল</h2><ol class="print-dalil">${dalil||'<li>প্রযোজ্য দলিলের তথ্য পাওয়া যায়নি।</li>'}</ol></section><section class="signatures"><h2>মুফতিদের সত্যায়ন</h2><div class="signature-grid">${signatures||'<p>সত্যায়নকারী মুফতির নাম যোগ করা হয়নি।</p>'}</div></section>`
  }
  function fitPrintReport(){
    const report=$('#printReport');if(!report)return;
    const measure=report.cloneNode(true);measure.removeAttribute('id');measure.classList.add('measuring');document.body.append(measure);
    const height=measure.getBoundingClientRect().height;measure.remove();
    const available=287*96/25.4;const zoom=height?Math.min(1,(available*.94)/height):1;
    document.documentElement.style.setProperty('--print-zoom',String(Math.max(.05,zoom)));
  }
  async function openPrint(){await document.fonts.ready;fitPrintReport();window.print()}
  window.addEventListener('beforeprint',()=>{if(!document.documentElement.style.getPropertyValue('--print-zoom'))fitPrintReport()});
  window.addEventListener('afterprint',()=>document.documentElement.style.removeProperty('--print-zoom'));

  $('#calcForm').addEventListener('submit',e=>{e.preventDefault();const err=$('#formError');try{const raw=collect();const estate=Number(raw.estate);if(!Number.isFinite(estate)||estate<=0)throw Error('বণ্টনযোগ্য সম্পদের পরিমাণ শূন্যের বেশি লিখুন।');const r=calculate(raw);err.hidden=true;renderResult(r,estate);localSave({inputs:raw,result:r});$('#results').scrollIntoView({behavior:'smooth',block:'start'});}catch(ex){err.textContent=ex.message;err.hidden=false;$('#results').hidden=true;}});
  $('#clearBtn').addEventListener('click',()=>{$('#calcForm').reset();heirNames={};inputs.querySelectorAll('.stepper input').forEach(i=>i.value=0);renderHeirNameInputs();$('#results').hidden=true;$('#formError').hidden=true;});
  function closeSidebar(){document.body.classList.remove('sidebar-open');$('#menuToggle').setAttribute('aria-expanded','false');$('#sidebarOverlay').hidden=true}$('#menuToggle').addEventListener('click',()=>{const open=!document.body.classList.contains('sidebar-open');document.body.classList.toggle('sidebar-open',open);$('#menuToggle').setAttribute('aria-expanded',String(open));$('#sidebarOverlay').hidden=!open});$('#sidebarOverlay').addEventListener('click',closeSidebar);document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSidebar()});const pageTitles={dashboard:'ড্যাশবোর্ড',calculator:'ক্যালকুলেটরসমূহ',library:'সিরাজী পাঠাগার',about:'আমার সম্পর্কে',settings:'সেটিংস'};function showPage(page){closeSidebar();document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.page===page));document.querySelectorAll('.page').forEach(p=>{const on=p.id===page;p.hidden=!on;p.classList.toggle('active',on)});$('#topPageTitle').textContent=pageTitles[page]||'AF-App';if(page==='calculator')showCalculatorHub();if(page==='library')loadLibrary();window.scrollTo({top:0,behavior:'smooth'})}document.querySelectorAll('.nav-item,.sidebar-brand').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));document.querySelectorAll('[data-go-page]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.goPage)));
  let faraidLessons=null,libraryMode=localStorage.getItem('af-app-library-mode')==='dalils'?'dalils':'lessons';
  async function loadLibrary(){const node=$('#libraryContent');try{const jobs=[];if(!window.sirajiData)jobs.push(fetch('data/siraji.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>window.sirajiData=d));if(!faraidLessons)jobs.push(fetch('data/faraid-lessons.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>faraidLessons=d));await Promise.all(jobs);prepareLessonFilters();renderLibrary();if(lastCalculation&&!$('#results').hidden)renderResult(lastCalculation.r,lastCalculation.estate)}catch{node.innerHTML='<div class="empty-state">পাঠাগার লোড করা যায়নি। ইন্টারনেট সংযোগ ফিরে এলে পৃষ্ঠাটি আবার খুলুন।</div>'}}
  function prepareLessonFilters(){const select=$('#libraryCategory');if(!select||select.dataset.ready||!faraidLessons)return;const categories=[...new Set(faraidLessons.units.map(x=>x.category))];select.innerHTML='<option value="all">সব বিভাগ</option>'+categories.map(x=>`<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');select.dataset.ready='true';$('#librarySearch').addEventListener('input',renderLibrary);select.addEventListener('change',renderLibrary);document.querySelectorAll('[data-library-mode]').forEach(button=>button.addEventListener('click',()=>{libraryMode=button.dataset.libraryMode;localStorage.setItem('af-app-library-mode',libraryMode);renderLibrary()}))}
  function renderLessonBody(paragraphs){let html='',tableRows=[];const flush=()=>{if(!tableRows.length)return;const cells=tableRows.map(row=>row.trim().replace(/^\|/,'').replace(/\|$/,'').split('|'));html+=`<div class="lesson-table-wrap"><table>${cells.map((row,i)=>`<tr>${row.map(cell=>`<${i===0?'th':'td'}>${escapeHtml(cell.trim())}</${i===0?'th':'td'}>`).join('')}</tr>`).join('')}</table></div>`;tableRows=[]};for(const raw of paragraphs){const s=String(raw||'').trim();if(!s)continue;if(/^\|[\s:|-]+\|$/.test(s))continue;if(s.startsWith('|')&&s.endsWith('|')){tableRows.push(s);continue}flush();const heading=s.replace(/^#{1,6}\s*/,'');if(/^#{1,6}\s*/.test(s)){html+=`<h3>${escapeHtml(heading)}</h3>`;continue}if(/^(?:ধাপ\s*[০-৯0-9]+[:：]|মাসআলা\s*[০-৯0-9]+[:：]|প্রশ্ন\s*[০-৯0-9]+|অধ্যায়ের সমাপ্তি|উপসংহার|গুরুত্বপূর্ণ সতর্কতা|সতর্কতা|শিক্ষার্থীদের (?:অনুশীলনী|জন্য|গুরুত্বপূর্ণ)|ঘটনার বিবরণ|ওয়ারিশদের অংশ|ওয়ারিশদের অংশ|মূল মাসআলা|সাহমের হিসাব|চূড়ান্ত বণ্টন|চূড়ান্ত বণ্টন|চূড়ান্ত অংশ|সম্পত্তির পরিমাণ|নির্ধারিত অংশ|ফলাফল|বিভাগ\s*[০-৯0-9]+[:：])/i.test(s)){html+=`<h4>${escapeHtml(s)}</h4>`;continue}if(/^[-•–]\s*/.test(s)){html+=`<p class="lesson-bullet">${escapeHtml(s.replace(/^[-•–]\s*/,''))}</p>`;continue}if(/^[\u0600-\u06FF\s،؛,.(): ﷺ]+$/.test(s)){html+=`<p class="lesson-arabic" lang="ar" dir="rtl">${escapeHtml(s)}</p>`;continue}html+=`<p>${escapeHtml(s)}</p>`}flush();return html}
  function renderLibrary(){const node=$('#libraryContent'),query=($('#librarySearch')?.value||'').trim().toLocaleLowerCase('bn'),category=$('#libraryCategory')?.value||'all';document.querySelectorAll('[data-library-mode]').forEach(b=>{const active=b.dataset.libraryMode===libraryMode;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active))});const categoryLabel=$('.library-category-label');if(categoryLabel)categoryLabel.hidden=libraryMode!=='lessons';if(libraryMode==='dalils'){const chapters=window.sirajiData?.chapters||[],filtered=chapters.filter(c=>`${c.title||''} ${c.titleBn||''} ${(c.sections||[]).map(s=>`${s.title||''} ${s.arabic||''} ${s.bengali||''}`).join(' ')}`.toLocaleLowerCase('bn').includes(query));$('#libraryCount').textContent=`${bnMoney(filtered.length)}টি অধ্যায়`;node.innerHTML=filtered.length?filtered.map(c=>`<details class="chapter"><summary><span class="lesson-card-title"><strong>${escapeHtml(c.titleBn||c.title||'অধ্যায়')}</strong><small>${escapeHtml(c.title||'সিরাজী দলিল')}</small></span></summary>${(c.sections||[]).map(s=>`<article><h3>${escapeHtml(s.title||'')}</h3><p class="arabic" lang="ar" dir="rtl">${escapeHtml(s.arabic||'')}</p>${s.bengali?`<p>${escapeHtml(s.bengali)}</p>`:''}${s.sourceRow?`<small>দলিল ${escapeHtml(s.sourceRow)}</small>`:''}</article>`).join('')}</details>`).join(''):'<div class="empty-state library-empty">এই খোঁজে কোনো দলিল পাওয়া যায়নি। অন্য শব্দ লিখে দেখুন।</div>';return}if(!faraidLessons){node.innerHTML='<div class="empty-state">পাঠ্যক্রম লোড হচ্ছে…</div>';return}const units=faraidLessons.units.filter(u=>(category==='all'||u.category===category)&&`${u.title} ${u.summary} ${u.paragraphs.join(' ')}`.toLocaleLowerCase('bn').includes(query));$('#libraryCount').textContent=`${bnMoney(units.length)}টি পাঠ · উৎস নথির সব বিষয় সংরক্ষিত`;node.innerHTML=units.length?units.map((u,i)=>`<details class="chapter lesson-card"><summary><span class="lesson-card-title"><strong>${escapeHtml(u.title)}</strong><small>${escapeHtml(u.category)} · ${bnMoney(u.paragraphs.length)}টি পাঠাংশ</small></span></summary><div class="lesson-body">${renderLessonBody(u.paragraphs)}<p class="lesson-source-note">${escapeHtml(faraidLessons.sourceNote)}</p></div></details>`).join(''):'<div class="empty-state library-empty">এই খোঁজে কোনো পাঠ পাওয়া যায়নি। অন্য শব্দ বা বিভাগ বেছে দেখুন।</div>'}
  const storage={db:null};
  function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('faraid-local',1);req.onupgradeneeded=()=>req.result.createObjectStore('state');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
  async function localSave(value){value.savedAt=new Date().toISOString();renderDashboard(value);try{const db=storage.db||await openDB();storage.db=db;db.transaction('state','readwrite').objectStore('state').put(value,'last');}catch{localStorage.setItem('faraid-last',JSON.stringify(value))}}
  async function restore(){try{storage.db=await openDB();const req=storage.db.transaction('state').objectStore('state').get('last');req.onsuccess=()=>{const d=req.result;renderDashboard(d);if(d?.inputs){$('#estate').value=d.inputs.estate;heirNames=d.inputs.heirNames||{};inputs.querySelectorAll('.stepper input').forEach(i=>i.value=d.inputs[i.name]||0);renderHeirNameInputs();try{renderResult(calculate(d.inputs),d.inputs.estate)}catch{}}};}catch{try{const d=JSON.parse(localStorage.getItem('faraid-last')||'null');renderDashboard(d);if(d?.inputs){lastSavedCalculation=d;$('#estate').value=d.inputs.estate;heirNames=d.inputs.heirNames||{};inputs.querySelectorAll('.stepper input').forEach(i=>i.value=d.inputs[i.name]||0);renderHeirNameInputs();try{renderResult(calculate(d.inputs),d.inputs.estate)}catch{}}}catch{renderDashboard(null)}}}
  $('#premiumToggle').checked=localStorage.getItem('premium-demo')==='true';$('#premiumToggle').addEventListener('change',e=>{localStorage.setItem('premium-demo',String(e.target.checked));$('.premium-setting').classList.toggle('is-on',e.target.checked);if(lastCalculation&&!$('#results').hidden)renderResult(lastCalculation.r,lastCalculation.estate)});$('.premium-setting').classList.toggle('is-on',$('#premiumToggle').checked);
  renderSigners();renderDashboard();const todayNode=$('#todayDate');if(todayNode)todayNode.textContent=new Intl.DateTimeFormat('bn-BD',{day:'numeric',month:'long',year:'numeric'}).format(new Date());$('#signersList').addEventListener('click',e=>{const b=e.target.closest('[data-remove-signer]');if(!b)return;signerList.splice(Number(b.dataset.removeSigner),1);localStorage.setItem('af-app-signers',JSON.stringify(signerList));renderSigners();renderDashboard();if(lastCalculation&&!$('#results').hidden)renderResult(lastCalculation.r,lastCalculation.estate)});$('#signerForm').addEventListener('submit',e=>{e.preventDefault();const field=$('#signerName'),value=field.value.trim();if(!value)return;signerList.push(value);localStorage.setItem('af-app-signers',JSON.stringify(signerList));field.value='';renderSigners();renderDashboard();if(lastCalculation&&!$('#results').hidden)renderResult(lastCalculation.r,lastCalculation.estate)});
  let deleteArmed=false,deleteTimer;$('#deleteDataBtn').addEventListener('click',async e=>{const button=e.currentTarget;if(!deleteArmed){deleteArmed=true;button.textContent='নিশ্চিত করতে আবার চাপুন';button.classList.add('delete-armed');clearTimeout(deleteTimer);deleteTimer=setTimeout(()=>{deleteArmed=false;button.textContent='এই ডিভাইসের সংরক্ষিত তথ্য মুছুন';button.classList.remove('delete-armed')},4000);return}clearTimeout(deleteTimer);deleteArmed=false;try{const db=storage.db||await openDB();db.transaction('state','readwrite').objectStore('state').clear()}catch{}localStorage.removeItem('faraid-last');lastSavedCalculation=null;renderDashboard(null);button.textContent='সংরক্ষিত তথ্য মুছে ফেলা হয়েছে';button.classList.remove('delete-armed');setTimeout(()=>{button.textContent='এই ডিভাইসের সংরক্ষিত তথ্য মুছুন'},2200)});
  let installEvent;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('#installPrompt').hidden=false;$('#installBtn').hidden=false});async function install(){if(!installEvent)return;installEvent.prompt();await installEvent.userChoice;installEvent=null;$('#installPrompt').hidden=true}$('#installBtn').addEventListener('click',install);$('#installAction').addEventListener('click',install);$('#installDismiss').addEventListener('click',()=>$('#installPrompt').hidden=true);
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
  window.Faraid={calculate,validate,fixtures:FIXTURES,runFixtures,engineScope:ENGINE_SCOPE};
  let activeCalculatorTool=null;
  const moneyText=value=>new Intl.NumberFormat('bn-BD',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number.isFinite(value)?value:0);
  const readNonNegative=(id,label,{allowZero=true}={})=>{const field=$('#'+id),value=field.value.trim()===''?0:Number(field.value);if(!Number.isFinite(value)||value<0||(!allowZero&&value===0))throw Error(`${label}: ${allowZero?'শূন্য বা তার বেশি':'শূন্যের বেশি'} সংখ্যা লিখুন।`);return value};
  function showCalculatorHub(){const hub=$('#calculatorHub');if(!hub)return;activeCalculatorTool=null;hub.hidden=false;document.querySelectorAll('[data-calculator-panel]').forEach(panel=>panel.hidden=true)}
  function openCalculatorTool(name){const panel=document.querySelector(`[data-calculator-panel="${name}"]`);if(!panel)return;activeCalculatorTool=name;$('#calculatorHub').hidden=true;document.querySelectorAll('[data-calculator-panel]').forEach(item=>item.hidden=item!==panel);panel.hidden=false;window.scrollTo({top:0,behavior:'smooth'})}
  $('#calculatorHub').addEventListener('click',event=>{const button=event.target.closest('[data-open-calculator]');if(button)openCalculatorTool(button.dataset.openCalculator)});
  document.querySelectorAll('[data-calculator-back]').forEach(button=>button.addEventListener('click',showCalculatorHub));
  document.querySelectorAll('.nav-item[data-page="calculator"], [data-go-page="calculator"]').forEach(button=>button.addEventListener('click',showCalculatorHub));
  $('#zakatNisabType').addEventListener('change',event=>{const silver=event.target.value==='silver';$('#nisabPriceLabel').textContent=silver?'রুপার প্রতি গ্রামের দাম (৳)':'স্বর্ণের প্রতি গ্রামের দাম (৳)';$('#zakatNisabPrice').placeholder=silver?'আজকের রুপার দাম লিখুন':'আজকের স্বর্ণের দাম লিখুন';$('#zakatResult').hidden=true});
  $('#zakatForm').addEventListener('submit',event=>{event.preventDefault();const error=$('#zakatError'),result=$('#zakatResult');try{const assets=[['zakatCash','নগদ ও ব্যাংকের টাকা'],['zakatGold','স্বর্ণ'],['zakatSilver','রুপা'],['zakatTrade','ব্যবসার পণ্য'],['zakatReceivable','পাওনা']].reduce((sum,[id,label])=>sum+readNonNegative(id,label),0),debt=readNonNegative('zakatDebt','দেনা'),net=Math.max(0,assets-debt),type=$('#zakatNisabType').value,price=readNonNegative('zakatNisabPrice','প্রতি গ্রামের দাম',{allowZero:false}),grams=type==='silver'?612.36:87.48,threshold=grams*price,yearComplete=$('#zakatYearComplete').checked,eligible=net>=threshold,payable=yearComplete&&eligible?net/40:0;error.hidden=true;result.hidden=false;result.innerHTML=`<div class="tool-result-head"><span>যাকাতযোগ্য নিট সম্পদ</span><strong>৳ ${moneyText(net)}</strong></div><dl class="tool-result-list"><div><dt>নিসাবের মূল্য</dt><dd>৳ ${moneyText(threshold)}</dd></div><div><dt>অবস্থা</dt><dd>${!yearComplete?'চান্দ্র বছর পূর্ণ হয়েছে কি না নিশ্চিত করুন':eligible?'নিসাব পূর্ণ':'নিসাব পূর্ণ হয়নি'}</dd></div></dl><div class="tool-result-total"><span>হিসাব অনুযায়ী যাকাত</span><strong>৳ ${moneyText(payable)}</strong></div><p>নিট সম্পদ থেকে ৳ ${moneyText(debt)} এখন পরিশোধযোগ্য দেনা বাদ দেওয়া হয়েছে।${payable?' ২.৫% (১/৪০) হারে হিসাব করা হয়েছে':''}</p>`}catch(ex){error.textContent=ex.message;error.hidden=false;result.hidden=true}});
  const areaUnits={decimal:{label:'শতাংশ',sqft:435.6},katha:{label:'কাঠা',sqft:720},bigha:{label:'বিঘা',sqft:14400},sqft:{label:'বর্গফুট',sqft:1},sqm:{label:'বর্গমিটার',sqft:10.7639104167},acre:{label:'একর',sqft:43560},hectare:{label:'হেক্টর',sqft:107639.104167}};
  $('#landForm').addEventListener('submit',event=>{event.preventDefault();const error=$('#landError'),result=$('#landResult');try{const amount=readNonNegative('landAmount','জমির পরিমাণ',{allowZero:false}),shares=readNonNegative('landShares','ভাগের সংখ্যা',{allowZero:false}),unit=$('#landUnit').value;if(!Number.isInteger(shares))throw Error('ভাগের সংখ্যা পূর্ণসংখ্যা লিখুন।');const sqft=amount*areaUnits[unit].sqft;if(!Number.isFinite(sqft)||!Number.isFinite(sqft/shares))throw Error('এই পরিমাণ দিয়ে হিসাব করা যাচ্ছে না।');const rows=[['শতাংশ',sqft/435.6],['কাঠা',sqft/720],['বিঘা',sqft/14400],['বর্গফুট',sqft],['বর্গমিটার',sqft/10.7639104167],['একর',sqft/43560]];error.hidden=true;result.hidden=false;result.innerHTML=`<div class="tool-result-head"><span>মোট জমি</span><strong>${moneyText(amount)} ${areaUnits[unit].label}</strong></div><div class="area-result-grid">${rows.map(([label,value])=>`<div><span>${label}</span><strong>${moneyText(value)}</strong></div>`).join('')}</div><div class="tool-result-total"><span>${moneyText(shares)} সমান ভাগে প্রতি ভাগ</span><strong>${moneyText(sqft/shares)} বর্গফুট</strong></div><p>প্রতি ভাগ ≈ ${moneyText(sqft/shares/435.6)} শতাংশ · ${moneyText(sqft/shares/720)} কাঠা</p>`}catch(ex){error.textContent=ex.message;error.hidden=false;result.hidden=true}});
  $('#basicOperation').addEventListener('change',event=>{$('#basicSecondLabel').textContent=event.target.value==='percent'?'শতকরা হার (%)':'দ্বিতীয় সংখ্যা'});
  $('#basicForm').addEventListener('submit',event=>{event.preventDefault();const error=$('#basicError'),result=$('#basicResult');try{const a=Number($('#basicFirst').value),b=Number($('#basicSecond').value),op=$('#basicOperation').value;if($('#basicFirst').value.trim()===''||$('#basicSecond').value.trim()===''||!Number.isFinite(a)||!Number.isFinite(b))throw Error('দুটি ঘরেই সঠিক সংখ্যা লিখুন।');if(op==='divide'&&b===0)throw Error('শূন্য দিয়ে ভাগ করা যায় না।');const value=op==='add'?a+b:op==='subtract'?a-b:op==='multiply'?a*b:op==='divide'?a/b:a*b/100;if(!Number.isFinite(value))throw Error('এই সংখ্যায় ফলাফল বের করা যাচ্ছে না।');error.hidden=true;result.hidden=false;result.innerHTML=`<div class="tool-result-head"><span>ফলাফল</span><strong>${moneyText(value)}</strong></div><p>${moneyText(a)} ${op==='add'?'+':op==='subtract'?'−':op==='multiply'?'×':op==='divide'?'÷':'×'} ${moneyText(op==='percent'?b/100:b)}${op==='percent'?` (${moneyText(b)}%)`:''} = ${moneyText(value)}</p>`}catch(ex){error.textContent=ex.message;error.hidden=false;result.hidden=true}});
  $('#shareFraction').addEventListener('change',event=>{document.querySelectorAll('.custom-fraction').forEach(field=>field.hidden=event.target.value!=='custom');$('#shareResult').hidden=true});
  $('#shareForm').addEventListener('submit',event=>{event.preventDefault();const error=$('#shareError'),result=$('#shareResult');try{const estate=readNonNegative('shareEstate','বণ্টনযোগ্য সম্পদ',{allowZero:false}),fraction=$('#shareFraction').value;let numerator,denominator;if(fraction==='custom'){numerator=readNonNegative('shareNumerator','লব',{allowZero:false});denominator=readNonNegative('shareDenominator','হর',{allowZero:false});if(!Number.isInteger(numerator)||!Number.isInteger(denominator)||numerator>denominator)throw Error('লব ও হর পূর্ণসংখ্যা দিন; লব হরের চেয়ে বড় হবে না।')}else{[numerator,denominator]=fraction.split('/').map(Number)}const value=estate*numerator/denominator;if(!Number.isFinite(value))throw Error('এই পরিমাণ দিয়ে হিসাব করা যাচ্ছে না।');error.hidden=true;result.hidden=false;result.innerHTML=`<div class="tool-result-head"><span>নির্ধারিত অংশ</span><strong>${numerator}/${denominator} · ৳ ${moneyText(value)}</strong></div><p>৳ ${moneyText(estate)} × ${numerator}/${denominator} = ৳ ${moneyText(value)}</p>`}catch(ex){error.textContent=ex.message;error.hidden=false;result.hidden=true}});
  restore();loadLibrary();
})();
