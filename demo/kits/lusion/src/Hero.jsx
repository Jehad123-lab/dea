// The first screen's text, placed where the site placed it (read from the live page at 1440×900).
// ✔ text, fonts, sizes, weights, colours and positions. ≈ units: viewport-relative absolute placement, not the site's own flex/grid.
const items = [
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:3",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.774902)",
      "top": "calc(var(--dea-h) * 0.056856)",
      "width": "calc(var(--dea-w) * 0.093294)",
      "height": "calc(var(--dea-h) * 0.049774)",
      "margin": "0",
      "background": "rgb(43, 46, 58)",
      "borderRadius": "87.5px"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:3>div:2>span:3>span:1",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.850304)",
      "top": "calc(var(--dea-h) * 0.079547)",
      "width": "calc(var(--dea-w) * 0.002734)",
      "height": "calc(var(--dea-h) * 0.004375)",
      "margin": "0",
      "background": "rgb(255, 255, 255)",
      "borderRadius": "100%"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:4",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.878928)",
      "top": "calc(var(--dea-h) * 0.059057)",
      "width": "calc(var(--dea-w) * 0.071072)",
      "height": "calc(var(--dea-h) * 0.049774)",
      "margin": "0",
      "background": "rgb(228, 230, 239)",
      "borderRadius": "87.5px"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:4>div:1>div:3>span:1",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.935059)",
      "top": "calc(var(--dea-h) * 0.081505)",
      "width": "calc(var(--dea-w) * 0.003038)",
      "height": "calc(var(--dea-h) * 0.004861)",
      "margin": "0",
      "background": "rgb(0, 0, 0)",
      "borderRadius": "100%"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:4>div:1>div:3>span:2",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.930436)",
      "top": "calc(var(--dea-h) * 0.081505)",
      "width": "calc(var(--dea-w) * 0.003038)",
      "height": "calc(var(--dea-h) * 0.004861)",
      "margin": "0",
      "background": "rgb(0, 0, 0)",
      "borderRadius": "100%"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>a:2>svg:1",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.05)",
      "top": "calc(var(--dea-h) * 0.06533)",
      "width": "calc(var(--dea-w) * 0.083333)",
      "height": "calc(var(--dea-h) * 0.026441)",
      "margin": "0",
      "background": "repeating-conic-gradient(#8a8a8a 0 25%, #6e6e6e 0 50%) 0 0 / 8px 8px"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:3>div:2>span:2",
    "tag": "span",
    "text": "LET'S TALK",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.790701)",
      "top": "calc(var(--dea-h) * 0.072793)",
      "width": "calc(var(--dea-w) * 0.050694)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.015556)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(255, 255, 255)",
      "textTransform": "uppercase",
      "textAlign": "center",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:4>div:1>span:1",
    "tag": "span",
    "text": "MENU",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.894727)",
      "top": "calc(var(--dea-h) * 0.074613)",
      "width": "calc(var(--dea-w) * 0.028472)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.015556)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.2",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "center",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:1",
    "tag": "div",
    "text": "We",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.279964)",
      "top": "calc(var(--dea-h) * 0.056635)",
      "width": "calc(var(--dea-w) * 0.038943)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:2",
    "tag": "div",
    "text": "create",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.323677)",
      "top": "calc(var(--dea-h) * 0.058195)",
      "width": "calc(var(--dea-w) * 0.071657)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:3",
    "tag": "div",
    "text": "3D",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.400008)",
      "top": "calc(var(--dea-h) * 0.060437)",
      "width": "calc(var(--dea-w) * 0.033578)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:4",
    "tag": "div",
    "text": "visual",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.438122)",
      "top": "calc(var(--dea-h) * 0.062696)",
      "width": "calc(var(--dea-w) * 0.0636)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:5",
    "tag": "div",
    "text": "storytelling",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.50638)",
      "top": "calc(var(--dea-h) * 0.06674)",
      "width": "calc(var(--dea-w) * 0.122222)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "transform": "rotate(1.3deg)",
      "transformOrigin": "50% 50%",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:2>div:1",
    "tag": "div",
    "text": "and",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.279991)",
      "top": "calc(var(--dea-h) * 0.115342)",
      "width": "calc(var(--dea-w) * 0.043056)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "transform": "rotate(2deg)",
      "transformOrigin": "50% 50%",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>div:3>div:2>div:1",
    "tag": "div",
    "text": "SCROLL",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.451986)",
      "top": "calc(var(--dea-h) * 0.963146)",
      "width": "calc(var(--dea-w) * 0.037694)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.016)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "left",
      "opacity": "0.93",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>div:3>div:2>div:2",
    "tag": "div",
    "text": "TO",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.491538)",
      "top": "calc(var(--dea-h) * 0.963342)",
      "width": "calc(var(--dea-w) * 0.013452)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.016)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "left",
      "opacity": "0.83",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>div:3>div:2>div:3",
    "tag": "div",
    "text": "EXPLORE",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.508369)",
      "top": "calc(var(--dea-h) * 0.963803)",
      "width": "calc(var(--dea-w) * 0.039512)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.016)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "left",
      "opacity": "0.57",
      "whiteSpace": "pre"
    }
  }
];
// ✔ where the site's canvas sat and the page background
const sceneCss = "html, body { background: rgb(255, 255, 255); }\n:root { --dea-w: min(100vw, calc(100vh * 1.6)); --dea-h: calc(var(--dea-w) * 0.625); }\n.dea-scene { left: calc((100vw - var(--dea-w)) / 2) !important; top: 0 !important; width: var(--dea-w) !important; height: var(--dea-h) !important; }\n.dea-scene canvas { width: 100% !important; height: 100% !important; }\n/* :hover, read from the site: `declared` is a rule its stylesheet holds, `measured` is the computed style before and after\n   a real pointer was moved over the element. Applied with !important because the kit places each item inline. */\n@media (hover: hover) and (pointer: fine) {\n  /* declared Go to home page */\n  [data-dea-k=\"body:2>div:2>header:1>div:1>a:2>svg:1\"] { pointer-events: auto; cursor: pointer; transition: color 0.5s !important; }\n  [data-dea-k=\"body:2>div:2>header:1>div:1>a:2>svg:1\"]:hover { outline-color: initial !important; outline-style: initial !important }\n  /* declared */\n  [data-dea-k=\"body:2>div:2>header:1>div:1>div:4>button:3>div:2>span:3>span:1\"] { pointer-events: auto; cursor: pointer; transition: transform 0.1s cubic-bezier(0.4, 0, 0.1, 1) !important; }\n  [data-dea-k=\"body:2>div:2>header:1>div:1>div:4>button:3>div:2>span:3>span:1\"]:hover { transform: scale(0) translateZ(0px) !important }\n  /* declared LET'S TALK */\n  [data-dea-k=\"body:2>div:2>header:1>div:1>div:4>button:3>div:2>span:2\"] { pointer-events: auto; cursor: pointer; transition: transform 0.3s cubic-bezier(0.4, 0, 0.1, 1) !important; }\n  [data-dea-k=\"body:2>div:2>header:1>div:1>div:4>button:3>div:2>span:2\"]:hover { transform: translate3d(1.5em, 0px, 0px) !important }\n  /* declared */\n  [data-dea-k=\"body:2>div:2>header:1>div:1>div:4>button:4>div:1>div:3>span:1\"] { pointer-events: auto; cursor: pointer; transition: transform 0.4s cubic-bezier(0.4, 0, 0.1, 1) !important; }\n  [data-dea-k=\"body:2>div:2>header:1>div:1>div:4>button:4>div:1>div:3>span:1\"]:hover { transform: translateY(-0.1em) translateZ(0px) rotate(270deg) !important }\n}\n";


export default function Hero() {
  return (
    <>
    <section style={{"position":"absolute","left":"calc((100vw - var(--dea-w)) / 2)","top":"0","width":"var(--dea-w)","height":"var(--dea-h)","overflow":"hidden"}}>
      {sceneCss && <style>{sceneCss}</style>}
      {items.map((it, i) => {
        const Tag = it.tag;
        // an image by URL, an inline SVG read from the page, or a text block
        if (Tag === 'img') return <img key={i} data-dea-k={it.k} src={it.html} alt="" style={it.style} />;
        if (Tag === 'video') return <video key={i} data-dea-k={it.k} src={it.html} autoPlay muted loop playsInline onLoadedMetadata={(e) => { if (it.vt && e.currentTarget.duration > it.vt) e.currentTarget.currentTime = it.vt; }} style={it.style} />;
        if (it.html) return <Tag key={i} data-dea-k={it.k} style={it.style} dangerouslySetInnerHTML={{ __html: it.html }} />;
        return (
          <Tag key={i} data-dea-k={it.k} data-dea-h="0" style={it.style}>
            {it.text}
          </Tag>
        );
      })}
    </section>
    </>
  );
}
