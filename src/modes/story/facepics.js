// The drawn portraits (assets/faces/<name>.webp, transparent) of the people in the story and of the commanders. How they were made: the notes folder of this step.
// showFace(canvas, name, px, mood): px is how wide the canvas stands on the page. mood: '' or one of FACE_MOODS, drawn in faces2/<name>-<mood>.webp; without that picture it is the ordinary one. readyFaces([[name, mood], ...]) fetches some beforehand. Until the picture is there the canvas is empty; if it cannot be had, the modelled face of sagafaces.js is shown.
'use strict';
let showFace, readyFaces;
const FACE_MOODS = ['angry', 'sad', 'shock', 'smile'];
{
  const pics = new Map(), none = new Set(); // none: moods that are not drawn, not asked for again on this visit
  const load = name => { // a promise of the picture, or of null; a failed one is asked for again the next time
    if (!pics.has(name)) pics.set(name, new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => { pics.delete(name); done(null); }; i.src = `assets/faces/${name}.webp`; }));
    return pics.get(name);
  };
  const moody = async (name, mood) => {
    const key = `${name}-${mood}`;
    if (!FACE_MOODS.includes(mood) || none.has(key)) return load(name);
    const pic = await load(key);
    if (!pic) none.add(key);
    return pic || load(name);
  };
  readyFaces = list => { for (const [name, mood] of list) moody(name, mood); };
  showFace = async (canvas, name, px, mood = '') => {
    const want = canvas.dataset.face = mood ? `${name}-${mood}` : name;
    canvas.width = canvas.height = Math.round(px * Math.min(3, Math.max(1, devicePixelRatio || 1)));
    const pic = await moody(name, mood);
    if (canvas.dataset.face !== want) return; // given to somebody else in the meantime
    const g = canvas.getContext('2d'), n = canvas.width;
    canvas.classList.toggle('drawn', !!pic);
    g.imageSmoothingEnabled = !!pic; g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, n, n);
    const w = pic && pic.width, near = px < 100 ? .76 : 1; // small ones come closer to the face
    if (pic) g.drawImage(pic, w * (1 - near) / 2, 0, w * near, w * near, 0, 0, n, n); else g.drawImage(sagaFace(name), 6, 6, 60, 60, 0, 0, n, n);
  };
}
