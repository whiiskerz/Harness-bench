/* MIL-DTL-26482 Series 2, shell 24 / insert 24-61: 61 x size-20 contacts.
   Labels follow the MIL-STD-1669 24-61 pin-front-view diagram (Conesys catalog, page 144).
   Coordinates are millimetres from the 24-61 contact-location table; Y is inverted for SVG.
   Pin face is the reference view; socket mating-face coordinates are mirrored. Verify the physical
   keying and mating-half orientation against the purchased connector before fabrication. */
(function(root){
 const labels=["A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M", "N", "P", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "m", "n", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "AA", "BB", "CC", "DD", "EE", "FF", "GG", "HH", "JJ", "KK", "LL", "MM", "NN", "PP"];
 const male=[[4.98, -12.7], [7.98, -11.05], [10.49, -8.71], [12.32, -5.84], [13.39, -2.57], [13.61, 0.76], [12.98, 4.17], [11.53, 7.29], [9.35, 9.93], [6.58, 11.94], [3.4, 13.18], [0, 13.64], [-3.4, 13.18], [-6.58, 11.94], [-9.35, 9.93], [-11.53, 7.29], [-12.98, 4.17], [-13.61, 0.76], [-13.39, -2.57], [-12.32, -5.84], [-10.49, -8.71], [-7.98, -11.05], [-4.98, -12.7], [-1.73, -11.53], [1.73, -11.53], [4.39, -9.22], [7.24, -7.19], [9.19, -4.44], [10.13, -1.17], [9.96, 2.24], [8.66, 5.41], [6.38, 7.98], [3.38, 9.63], [0, 10.21], [-3.38, 9.63], [-6.38, 7.98], [-8.66, 5.41], [-9.96, 2.24], [-10.13, -1.17], [-9.19, -4.44], [-7.24, -7.19], [-4.39, -9.22], [0, -8.59], [3.73, -5.66], [6.02, -3.1], [6.78, 0.25], [5.79, 3.53], [3.33, 5.92], [0, 6.78], [-3.33, 5.92], [-5.79, 3.53], [-6.78, 0.25], [-6.02, -3.1], [-3.73, -5.66], [0, -5.08], [2.67, -2.39], [3.43, 1.04], [0, 3.35], [-3.43, 1.04], [-2.67, -2.39], [0, 0]];
 const female=male.map(([x,y])=>[-x,y]); /* catalog lists the socket face as the mirror image of the pin face */
 root.WF_MS3476={labels,male,female,shellDia:31.2,keyY:-15.6,
  source:'MIL-STD-1669 insert 24-61, pin-front-view coordinates; 61 x size 20 contacts; Conesys MIL-DTL-26482 Series 2 catalog, page 144'};
})(typeof window!=='undefined'?window:globalThis);
