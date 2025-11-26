// Validator Logic for Client-Side Highlighting
export const Validator = {
  checkHit: (group, card) => {
      let type = group._type;
      
      if(!type) {
          if (Validator.isSet(group, 3)) type = 'set';
          const nats = group.filter(c => c.type !== 'WILD');
          if(nats.length >= 2) {
              const sorted = [...nats].sort((a,b) => a.value - b.value);
              if(sorted[sorted.length-1].value !== sorted[0].value) type = 'run';
              else type = 'set';
          }
          if (Validator.isColor(group, 3) && type !== 'run') type = 'color';
          if (!type && Validator.isRun(group, 3)) type = 'run';
      }

      if(card.type === 'WILD') return true; 

      if(type === 'set') {
          const natural = group.find(c => c.type !== 'WILD');
          if(!natural) return true; 
          return card.value === natural.value;
      }

      if(type === 'color') {
          const natural = group.find(c => c.type !== 'WILD');
          if(!natural) return true;
          return card.color === natural.color;
      }

      if(type === 'run') {
          const naturals = group.filter(c => c.type !== 'WILD').sort((a,b) => a.value - b.value);
          if(naturals.length === 0) return true;

          const min = naturals[0].value;
          const max = naturals[naturals.length-1].value;

          if(card.value === min - 1) return true;
          if(card.value === max + 1) return true;
          if(card.value > min && card.value < max) {
              if(!naturals.find(c => c.value === card.value)) return true;
          }
          return false;
      }
      return false;
  },

  isSet: (cards, minCount) => {
    if(cards.length < minCount) return false;
    const natural = cards.find(c => c.type !== 'WILD');
    const val = natural ? natural.value : null;
    if(!val) return true; 
    return cards.every(c => c.type === 'WILD' || c.value === val);
  },

  isColor: (cards, minCount) => {
    if(cards.length < minCount) return false;
    const natural = cards.find(c => c.type !== 'WILD');
    const col = natural ? natural.color : null;
    if(!col) return true; 
    return cards.every(c => c.type === 'WILD' || c.color === col);
  },

  isRun: (cards, minCount) => {
    if(cards.length < minCount) return false;
    let naturals = cards.filter(c => c.type !== 'WILD').sort((a,b) => a.value - b.value);
    if(naturals.length === 0) return true; 
    for(let i=0; i<naturals.length-1; i++) {
        let diff = naturals[i+1].value - naturals[i].value;
        if(diff === 0) return false; 
        if(diff > 1) { }
    }
    return true;
  }
};