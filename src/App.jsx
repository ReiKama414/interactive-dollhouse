import { createRef, useEffect, useReducer, useRef } from 'react';
import ApartmentEngine from './engine/ApartmentEngine.js';

/* the scene keeps its own state; the UI re-renders from engine.renderVals() */
const REFS = ['canvasRef', 'leftRef', 'leftBodyRef', 'libRef', 'libBodyRef', 'barRef', 'hintRef', 'skipRef', 'loadRef', 'catRef'];

const mono = { fontFamily: "'JetBrains Mono',monospace" };
const label = { ...mono, fontSize: 8, letterSpacing: '.15em', color: '#7b8189' };
const panel = {
  position: 'absolute', top: 14, background: '#fff', border: '1px solid #12141a', borderRadius: 10,
  boxShadow: '0 14px 34px rgba(3,5,10,.5)', zIndex: 7,
};
const headBtn = { border: '1px solid #12141a', background: '#fff', borderRadius: 6, width: 26, height: 24, fontSize: 11, lineHeight: 1, cursor: 'pointer' };
const divider = <div style={{ height: 1, background: '#e3e5e8', margin: '11px 0 9px' }} />;
const plainBtn = { border: '1px solid #12141a', background: '#fff', borderRadius: 6, padding: '5px 4px', fontSize: 9, fontWeight: 600, letterSpacing: '.07em', cursor: 'pointer' };

function Swatches({ list, cols }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols},1fr)`, gap: 4 }}>
      {list.map(s => <button key={s.name} onClick={s.pick} title={s.name} style={s.style} />)}
    </div>
  );
}

function Toggles({ list, cols = 2 }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols},1fr)`, gap: 4 }}>
      {list.map(t => <button key={t.label} onClick={t.pick} style={t.style}>{t.label}</button>)}
    </div>
  );
}

export default function App(props) {
  const [, rerender] = useReducer(n => n + 1, 0);
  const engineRef = useRef(null);
  if (!engineRef.current) {
    const refs = Object.fromEntries(REFS.map(k => [k, createRef()]));
    engineRef.current = new ApartmentEngine(refs, props, rerender);
  }
  const eng = engineRef.current;
  if (import.meta.env.DEV) window.__apt = eng;   // dev-only handle for inspecting the scene from the console

  useEffect(() => {
    eng.mount();
    return () => eng.dispose();
  }, [eng]);
  useEffect(() => { if (eng.renderer) eng.update(); });

  const v = eng.renderVals();

  return (
    <div style={{ position: 'relative', width: '100%', height: '100vh', minHeight: 520, overflow: 'hidden', background: '#07080c', fontFamily: "'Space Grotesk',Helvetica,sans-serif", color: '#12141a' }}>
      <canvas ref={v.canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'grab' }} />

      {/* ---- left: room editor ---- */}
      <div ref={v.leftRef} style={{ ...panel, left: 14, width: 206 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '9px 10px' }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.07em' }}>ROOM EDITOR</div>
            <div style={{ ...label, marginTop: 2 }}>NEO TOKYO / 1R</div>
          </div>
          <button onClick={v.toggleLeft} title="Collapse" style={headBtn}>{v.leftGlyph}</button>
        </div>

        <div ref={v.leftBodyRef} style={{ padding: '0 10px 10px' }}>
          <div style={{ ...label, margin: '2px 0 6px' }}>STYLE — WALL</div>
          <Swatches list={v.wallSwatches} cols={6} />
          <div style={{ ...label, margin: '9px 0 6px' }}>FLOOR</div>
          <Swatches list={v.floorSwatches} cols={6} />
          <div style={{ ...label, margin: '9px 0 6px' }}>ACCENT</div>
          <Swatches list={v.accentSwatches} cols={4} />

          {divider}
          <div style={{ ...label, marginBottom: 6 }}>LIGHTING</div>
          <Toggles list={v.times} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '9px 0 1px' }}>
            <span style={{ ...label, letterSpacing: '.12em' }}>NEON</span>
            <span style={{ ...mono, fontSize: 8 }}>{v.neonLabel}</span>
          </div>
          <input type="range" min="0" max="180" step="5" value={v.neonV} onChange={v.onNeon} style={{ width: '100%', height: 14, accentColor: '#12141a', cursor: 'pointer' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '5px 0 1px' }}>
            <span style={{ ...label, letterSpacing: '.12em' }}>BRIGHTNESS</span>
            <span style={{ ...mono, fontSize: 8 }}>{v.brightLabel}</span>
          </div>
          <input type="range" min="40" max="190" step="5" value={v.brightV} onChange={v.onBright} style={{ width: '100%', height: 14, accentColor: '#12141a', cursor: 'pointer' }} />

          {divider}
          <div style={{ ...label, marginBottom: 6 }}>VIEW</div>
          <Toggles list={v.views} />
          <button className="hov" onClick={v.resetCam} style={{ ...plainBtn, width: '100%', marginTop: 4 }}>RESET CAMERA</button>

          {divider}
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="hov" onClick={v.replay} style={{ ...plainBtn, flex: 1 }}>REPLAY</button>
            <button className="hov" onClick={v.resetRoom} style={{ ...plainBtn, flex: 1 }}>RESET ROOM</button>
          </div>
          <div style={{ ...label, letterSpacing: '.13em', marginTop: 8 }}>OBJECTS {v.count}</div>
        </div>
      </div>

      {/* ---- right: furniture library ---- */}
      <div ref={v.libRef} style={{ ...panel, right: 14, width: 198, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '9px 10px' }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.07em' }}>FURNITURE</div>
            <div style={{ ...label, marginTop: 2 }}>{v.catCount} ITEMS</div>
          </div>
          <button onClick={v.toggleLib} title="Collapse" style={headBtn}>{v.libGlyph}</button>
        </div>
        <div ref={v.libBodyRef} style={{ padding: '0 10px 10px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginBottom: 7 }}>
            {v.cats.map(c => <button key={c.label} onClick={c.pick} style={c.style}>{c.label}</button>)}
          </div>
          <div style={{ display: 'grid', gap: 3 }}>
            {v.libItems.map(it => (
              <button key={it.label} className="lib" onClick={it.add}>
                <span style={it.icon} />{it.label}
                <span style={{ ...mono, marginLeft: 'auto', fontSize: 8, color: '#9aa0a7' }}>{it.tag}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ---- selection toolbar ---- */}
      {v.hasSel && (
        <div ref={v.barRef} style={{ position: 'absolute', left: '50%', bottom: 18, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 5, padding: '6px 8px', background: '#fff', border: '1px solid #12141a', borderRadius: 10, boxShadow: '0 14px 34px rgba(3,5,10,.5)', zIndex: 8 }}>
          <div style={{ display: 'grid', gap: 1, marginRight: 4, minWidth: 64 }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '.06em' }}>{v.selName}</div>
            <div style={{ ...mono, fontSize: 7.5, letterSpacing: '.12em', color: '#7b8189' }}>{v.selHint}</div>
          </div>
          <button onClick={v.rotL} title="Rotate left" style={v.btn}>⟲</button>
          <button onClick={v.rotR} title="Rotate right" style={v.btn}>⟳</button>
          <button onClick={v.smaller} title="Smaller" style={v.btn}>−</button>
          <button onClick={v.bigger} title="Bigger" style={v.btn}>＋</button>
          <button onClick={v.raise} title="Raise" style={v.btn}>↑</button>
          <button onClick={v.lower} title="Lower" style={v.btn}>↓</button>
          <button onClick={v.dup} title="Duplicate" style={v.btn}>⧉</button>
          <button onClick={v.del} title="Delete" style={{ border: '1px solid #12141a', background: '#12141a', color: '#fff', borderRadius: 6, width: 28, height: 26, fontSize: 11, cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {v.introRunning && (
        <button onClick={v.skip} ref={v.skipRef} style={{ ...mono, position: 'absolute', left: '50%', top: 16, transform: 'translateX(-50%)', border: '1px solid rgba(255,255,255,.5)', background: 'rgba(10,12,18,.62)', color: '#fff', borderRadius: 7, padding: '6px 14px', fontSize: 9, letterSpacing: '.2em', cursor: 'pointer', zIndex: 9 }}>SKIP INTRO</button>
      )}

      {/* ---- cyber cat menu ---- */}
      <div ref={v.catRef} style={{ position: 'absolute', right: 14, bottom: 18, display: 'grid', justifyItems: 'end', gap: 5, zIndex: 8 }}>
        {v.catOpen && (
          <div style={{ display: 'grid', gap: 3, padding: 7, background: '#fff', border: '1px solid #12141a', borderRadius: 9, boxShadow: '0 12px 30px rgba(3,5,10,.5)', minWidth: 104 }}>
            <div style={{ ...label, marginBottom: 2 }}>CYBER CAT</div>
            {v.catCmds.map(c => <button key={c.label} onClick={c.pick} style={c.style}>{c.label}</button>)}
          </div>
        )}
        <button onClick={v.toggleCat} title="Cyber cat" style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid #12141a', background: '#fff', borderRadius: 9, padding: '6px 10px', fontSize: 10, fontWeight: 700, letterSpacing: '.08em', cursor: 'pointer', boxShadow: '0 12px 30px rgba(3,5,10,.5)' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22d3ee', border: '1px solid #12141a', display: 'block' }} />CAT
        </button>
      </div>

      <div ref={v.hintRef} style={{ ...mono, position: 'absolute', left: 236, bottom: 14, fontSize: 8, letterSpacing: '.13em', color: 'rgba(255,255,255,.34)', zIndex: 5, lineHeight: 1.8 }}>
        DRAG — ORBIT · SCROLL — ZOOM · SHIFT-DRAG — PAN<br />CLICK OBJECT — SELECT · DRAG OBJECT — PLACE
      </div>

      <div ref={v.loadRef} className="loading">LOADING APARTMENT</div>
    </div>
  );
}
