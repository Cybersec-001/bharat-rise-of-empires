/* NOT DEPLOYED - dead end, do not enable.
   This step hides the House_4 at (8.6, -12.3) on the theory that it was the tall dark slab at the
   right of the wide shot. Hiding it does not remove the slab, so enabling this only deletes a house.
   Kept as a record of the search; it is deliberately absent from game/50-art.js. */
/* BHARAT art - the slab: a House_4 at the plaza edge rendered as a 9 m dark shard across the right of the frame */
'use strict';
(function () {
  const B = window.B;

  B.artStep('80-house', function () {
    let hidden = 0;
    B.walk(B.worldRoot, function (e) {
      if (e.name !== 'House_4' || !e.enabled) return;
      const q = e.getPosition();
      if (Math.abs(q.x - 8.6) < 1.6 && Math.abs(q.z + 12.3) < 1.6) { e.enabled = false; hidden++; }
    });
    if (B.artLog) B.artLog['80-house'] = hidden;
  });
})();
