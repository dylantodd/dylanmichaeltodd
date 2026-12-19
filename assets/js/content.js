/* The first item in “scribbles” makes that shelf visible.
   List a piece once and assign it to any combination of collections.
   Original project records with 'projects' still appear in Lab. */
window.STUDIO = {
  pieces: [
    {
      id: 'playstyle-lab', sections: ['lab'], kind: 'Research',
      name: 'Playstyle Lab', image: 'assets/img/playstyle.svg',
      alt: 'A game controller powers a factory with glowing windows.',
      tags: ['Code','Games','Work'],
      description: 'What keeps you playing until two in the morning? Where could you find that same pull in your work?',
      github: 'https://github.com/dylantodd/playstyle-lab', privateRepo: true
    },
    {
      id: 'undertone', sections: ['lab','art'], kind: 'Interactive',
      name: 'Undertone', image: 'assets/img/undertone.webp',
      tags: ['Code','Sound','Motion'],
      description: 'Five soundscapes drawn in light. Turn up the sound and run a finger through the current.',
      url: '#top', action: 'Play with Undertone'
    },
    {
      id: 'threshold', sections: ['art'], kind: 'Print',
      name: 'From Thought to Threshold', image: 'assets/img/score.webp', fit: 'contain',
      tags: ['Code','Print','Generative'],
      description: 'Type a word or phrase and watch it take shape, one letter at a time.',
      interactive: 'threshold', action: 'Make a print'
    },
    {
      id: 'sleightwave', sections: ['art'], kind: 'Gloving',
      name: 'Sleightwave', image: 'assets/img/sleightwave.webp',
      alt: 'Five fingertip lights tracing pink and gold arcs.',
      tags: ['Motion','Light','Flow arts'],
      url: 'https://www.tiktok.com/@sleightwave', action: 'Watch on TikTok'
    },
    {
      id: 'flowbiwan', sections: ['art'], kind: 'Saber',
      name: 'Flowbi-Wan', image: 'assets/img/flowbiwan.svg',
      alt: 'A single silver-blue saber traces an arc through a field of stars.',
      tags: ['Motion','Light','Flow arts'],
      url: 'https://www.tiktok.com/@flowbiwan', action: 'Watch on TikTok'
    }
  ]
};
