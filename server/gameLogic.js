const COLORS = ['RED', 'BLUE', 'YELLOW', 'GREEN'];

const PHASES = [
  { id: 1, desc: "2 Drillinge", req: [{type: 'set', count: 3}, {type: 'set', count: 3}] },
  { id: 2, desc: "1 Drilling + 1 Viererfolge", req: [{type: 'set', count: 3}, {type: 'run', count: 4}] },
  { id: 3, desc: "1 Vierling + 1 Viererfolge", req: [{type: 'set', count: 4}, {type: 'run', count: 4}] },
  { id: 4, desc: "1 Siebenerfolge", req: [{type: 'run', count: 7}] },
  { id: 5, desc: "1 Achterfolge", req: [{type: 'run', count: 8}] },
  { id: 6, desc: "1 Neunerfolge", req: [{type: 'run', count: 9}] },
  { id: 7, desc: "2 Vierlinge", req: [{type: 'set', count: 4}, {type: 'set', count: 4}] },
  { id: 8, desc: "7 Karten einer Farbe", req: [{type: 'color', count: 7}] },
  { id: 9, desc: "1 Fünfling + 1 Zwilling", req: [{type: 'set', count: 5}, {type: 'set', count: 2}] },
  { id: 10, desc: "1 Fünfling + 1 Drilling", req: [{type: 'set', count: 5}, {type: 'set', count: 3}] }
];

class Deck {
  constructor() {
    this.cards = [];
    this.generate();
    this.shuffle();
  }
  generate() {
    COLORS.forEach(color => {
      for (let i = 1; i <= 12; i++) {
        this.cards.push({ id: `${color}-${i}-1`, type: 'NUMBER', color, value: i });
        this.cards.push({ id: `${color}-${i}-2`, type: 'NUMBER', color, value: i });
      }
    });
    for (let i = 1; i <= 8; i++) {
      this.cards.push({ id: `WILD-${i}`, type: 'WILD', color: null, value: null });
    }
  }
  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }
}

const Validator = {
  
  // Sortiert eine Gruppe visuell ansprechend
  sortGroup: (group, type) => {
      const sorted = [...group];
      if (type === 'run') {
          // Joker nach hinten oder vorne ist komplex, hier simpler Sort nach Value
          return sorted.sort((a,b) => {
              const valA = a.type === 'WILD' ? 100 : a.value;
              const valB = b.type === 'WILD' ? 100 : b.value;
              return valA - valB;
          });
      } else {
          // Set/Color: Nach Werten sortieren
          return sorted.sort((a,b) => {
              const valA = a.type === 'WILD' ? 100 : a.value;
              const valB = b.type === 'WILD' ? 100 : b.value;
              return valA - valB;
          });
      }
  },

  validateSmart: (selectedCards, phaseIndex) => {
    if(!PHASES[phaseIndex-1]) return { valid: false, msg: "Ungültige Phase ID" };
    const requirements = PHASES[phaseIndex-1].req;

    const totalNeeded = requirements.reduce((acc, r) => acc + r.count, 0);
    if(selectedCards.length < totalNeeded) {
        return { valid: false, msg: `Zu wenige Karten ausgewählt.` };
    }

    const result = Validator.solveRequirements(selectedCards, requirements, []);
    
    if(result) {
        // Gruppen sortieren und Typ speichern
        const sortedGroups = result.map((group, idx) => {
            const reqType = requirements[idx].type;
            const s = Validator.sortGroup(group, reqType);
            s._type = reqType;
            return s;
        });
        return { valid: true, groups: sortedGroups };
    } else {
        return { valid: false, msg: "Karten passen nicht zur Phase." };
    }
  },

  solveRequirements: (remainingCards, remainingReqs, collectedGroups) => {
      if (remainingReqs.length === 0) {
          if(remainingCards.length === 0) return collectedGroups;
          else return null; 
      }

      const currentReq = remainingReqs[0];
      const nextReqs = remainingReqs.slice(1);
      const potentialSubsets = Validator.generateValidSubsets(remainingCards, currentReq);
      
      for (const subset of potentialSubsets) {
          const subsetIds = subset.map(c => c.id);
          const nextRemaining = remainingCards.filter(c => !subsetIds.includes(c.id));
          const res = Validator.solveRequirements(nextRemaining, nextReqs, [...collectedGroups, subset]);
          if (res) return res; 
      }
      return null;
  },

  generateValidSubsets: (cards, req) => {
      const validSubsets = [];
      const getCombinations = (arr, minLen) => {
          const result = [];
          const f = (active, rest) => {
              if (active.length >= minLen) result.push(active);
              if (rest.length === 0) return;
              for (let i = 0; i < rest.length; i++) f([...active, rest[i]], rest.slice(i + 1));
          };
          f([], arr);
          return result;
      };

      if (req.type === 'color') {
          const colors = ['RED', 'BLUE', 'GREEN', 'YELLOW'];
          for(const col of colors) {
              const matching = cards.filter(c => c.type === 'WILD' || c.color === col);
              if(matching.length >= req.count) validSubsets.push(matching); 
          }
      } 
      else if (req.type === 'set') {
           const values = new Set(cards.filter(c => c.type !== 'WILD').map(c => c.value));
           if(values.size === 0 && cards.length >= req.count) validSubsets.push(cards); // Nur Joker
           values.forEach(val => {
               const matching = cards.filter(c => c.type === 'WILD' || c.value === val);
               if(matching.length >= req.count) {
                   const combos = getCombinations(matching, req.count);
                   combos.forEach(sub => {
                       if(Validator.isSet(sub, req.count)) validSubsets.push(sub);
                   });
               }
           });
      }
      else if (req.type === 'run') {
          const combos = getCombinations(cards, req.count);
          combos.forEach(sub => {
              if(Validator.isRun(sub, req.count)) validSubsets.push(sub);
          });
      }
      validSubsets.sort((a,b) => b.length - a.length);
      return validSubsets;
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
    let wilds = cards.filter(c => c.type === 'WILD').length;

    if(naturals.length === 0) return true; 

    for(let i=0; i<naturals.length-1; i++) {
        let diff = naturals[i+1].value - naturals[i].value;
        if(diff === 0) return false; 
        if(diff > 1) {
            let needed = diff - 1;
            if(wilds >= needed) wilds -= needed;
            else return false;
        }
    }
    return true;
  },

  checkHit: (group, card) => {
      let type = group._type;
      if(!type) {
         if(Validator.isSet(group, 3)) type = 'set';
         const nats = group.filter(c => c.type !== 'WILD');
         if(nats.length >= 2 && nats[0].value !== nats[1].value) type = 'run';
         if(Validator.isColor(group, 3) && type !== 'run') type = 'color'; 
         if(!type && Validator.isRun(group, 3)) type = 'run';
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
          if(card.value > min && card.value < max && !naturals.find(c => c.value === card.value)) return true;
          return false;
      }
      return false;
  }
};

module.exports = { Deck, PHASES, Validator };