// A small editorial selection of specific buying decisions. Each link opens
// two checked layouts on the same desk, with just one model changed.
export const guides = [
  {
    slug: 'logitech-mx-keys-s-vs-mx-keys-mini', title: 'Logitech MX Keys S vs MX Keys Mini',
    cat: 'keyboard', ids: ['full', 'mx-keys-mini'], short: ['MX Keys S', 'MX Keys Mini'], desk: 'work',
    question: 'How much space does the number pad take?',
    answer: 'The Mini frees about 5.3 inches (13.4 cm) of width. Both keyboards need about 5.2 inches of depth, so switching to the Mini helps most when your mouse feels crowded.',
    measure: 'Distance from the keyboard to the right desk edge',
    value: (s, item) => s.desk.w - s.pos.keyboard.x - item.w,
    takeaway: 'Keep the MX Keys S if you use the number pad regularly. In this layout, both keyboards start at the same point on the left. Switching to the Mini opens space on the right for your mouse. The mouse still takes up part of that gap.',
    try: 'Keep your left edge fixed and move your mouse through a full sweep. If you hit the keyboard, try the Mini layout with your own desk size.'
  },
  {
    slug: 'dell-s2725ds-vs-s3425dw', title: 'Dell S2725DS vs S3425DW',
    cat: 'monitor', ids: ['mon27', 'mon34'], short: ['27″ S2725DS', '34″ S3425DW'], desk: 'work',
    question: 'Will a 34-inch ultrawide leave room for a keyboard?',
    answer: 'Both Dell monitors fit our 48 × 24 inch desk with the same keyboard, mouse and mat. The 34-inch screen needs about 7.7 inches more width, while its stand takes about 0.9 inches more depth.',
    measure: 'Clear depth in front of the stand',
    value: (s, item) => s.desk.d - s.pos.monitor.y - item.d,
    takeaway: 'The 27-inch screen leaves more room at the sides for speakers. If you want the wider screen, check the stand first. The keyboard and mouse sit in front of it, so a deeper stand can crowd both even when the screen fits across the desk.',
    try: 'Both drawings start the monitor 2 cm from the back edge. Allow extra space for cable bends and wall clearance. Move the screen forward in the builder to see what happens to the keyboard and mat.'
  },
  {
    slug: 'logitech-g305-vs-g203', title: 'Logitech G305 vs G203',
    cat: 'mouse', ids: ['g305', 'g203'], short: ['G305 LIGHTSPEED', 'G203 LIGHTSYNC'], desk: 'gaming',
    question: 'Does going wireless change the mouse footprint?',
    answer: 'The G305 and G203 have the same 62.1 × 116.6 mm footprint. The wired G203 weighs 14 g less. The wireless G305 removes the need to route a cable along the top of the mouse pad.',
    measure: 'Side-to-side travel inside the pad',
    value: (s, item, SV) => SV.get('pad', s.pick.pad).w - item.w,
    takeaway: 'Choose the G203 if you prefer a lighter mouse and have room for its cable. The G305 gives you the same space to move without a cable passing over the pad. The drawings show the mouse bodies only.',
    try: 'Travel here means the total distance the body can slide from one side of the pad to the other. Start in the center and you have half that distance in each direction. Leave a margin for your hand.'
  },
  {
    slug: 'logitech-mx-master-3s-vs-mx-master-4', title: 'Logitech MX Master 3S vs MX Master 4',
    cat: 'mouse', ids: ['mxm3s', 'mxmaster4'], short: ['MX Master 3S', 'MX Master 4'], desk: 'work',
    question: 'Will the MX Master 4 fit in the same space?',
    answer: 'The MX Master 4 is about 4 mm wider, 3 mm longer and 9 g heavier than the MX Master 3S Bluetooth Edition. Both fit beside the compact keyboard on our 48 × 24 inch work desk.',
    measure: 'Space between the keyboard and mouse',
    value: (s, item, SV) => s.pos.mouse.x - s.pos.keyboard.x - SV.get('keyboard', s.pick.keyboard).w,
    takeaway: 'On this desk, changing the keyboard makes a bigger difference to mouse room than changing between these mice. Keep the 3S in mind for a narrow gap. With the 4, check your clearance on the thumb side before ordering.',
    try: 'Open either layout and change the keyboard to your usual size. Drag the mouse toward the keyboard to check your closest approach. The model checks the body of the mouse and leaves your hand position up to you.'
  },
  {
    slug: 'steelseries-qck-small-vs-medium', title: 'SteelSeries QcK Small vs Medium',
    cat: 'pad', ids: ['qcks', 'qckm'], short: ['QcK Small', 'QcK Medium'], desk: 'compact',
    question: 'Which size leaves room on a 40 × 20 inch desk?',
    answer: 'Both pads fit beside a compact keyboard. The QcK Medium gives you 7 cm more width and 6 cm more depth. The Small leaves that room on the desk for other gear.',
    measure: 'Space from the pad to the right desk edge',
    value: (s, item) => s.desk.w - s.pos.pad.x - item.w,
    takeaway: 'Use the Small if a notebook, speaker or other accessory needs space to the right of your mouse. Choose the Medium if you make wider sweeps. Its extra width gives a centered mouse 3.5 cm more travel on either side.',
    try: 'These layouts use the compact Pebble Keys 2. Check the fit with your actual keyboard. A wider board can push the pad toward the desk edge.'
  }
];

export function matchingGuide(a, b) {
  return guides.find(g => g.ids.includes(a.id) && g.ids.includes(b.id));
}
