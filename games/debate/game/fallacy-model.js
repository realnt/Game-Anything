(() => {
  const byId = Object.fromEntries(window.DEBATE_FALLACIES.entries.map(e=>[e.id,e]));
  const families=Object.keys(window.DEBATE_FALLACIES.families);
  const guided=['strawman','personal','tradition','emotion','sound','sample','cause','slope','either'];
  const rotate=(array,n)=>[...array.slice(n%array.length),...array.slice(0,n%array.length)];
  const otherFamilies=(family,offset)=>rotate(families.filter(f=>f!==family),offset).slice(0,2);
  const item=(id,variant=0)=>({id,variant});
  function options(id,step,offset) {
    if (step==='family') {
      const family=byId[id]?.family;
      return rotate([...(family?[family,...otherFamilies(family,offset)]:otherFamilies(null,offset).concat(rotate(families,offset)[2])), 'sound'],offset);
    }
    if (id==='sound') return rotate(['sample','cause','either','sound'],offset);
    const entry=byId[id];
    return rotate([id,...entry.neighbors.slice(0,2),'sound'],offset);
  }
  function queue(mode, stats) {
    if(mode==='guided') return guided.map(id=>item(id));
    const ids = mode==='review' ? guided.filter(id=>stats[id]?.missed) : guided;
    return ids.map(id=>item(id, 1 - ((stats[id]?.variant ?? 0) % 2)));
  }
  function record(stats,id,variant,correct) {
    const previous=stats[id]??{shown:0,hits:0};
    return {...stats,[id]:{shown:previous.shown+1,hits:previous.hits+Number(correct),missed:!correct,variant}};
  }
  const randomGuessProbability = options('strawman','type',0).length ** -1;
  window.FallacyModel={byId,guided,options,queue,record,randomGuessProbability};
})();
