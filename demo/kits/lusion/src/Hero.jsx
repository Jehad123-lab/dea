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
      "top": "calc(var(--dea-h) * 0.055556)",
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
      "top": "calc(var(--dea-h) * 0.078247)",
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
      "top": "calc(var(--dea-h) * 0.055556)",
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
      "top": "calc(var(--dea-h) * 0.078003)",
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
      "top": "calc(var(--dea-h) * 0.078003)",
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
      "top": "calc(var(--dea-h) * 0.071493)",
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
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "cursor": "pointer",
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
      "top": "calc(var(--dea-h) * 0.071111)",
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
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "cursor": "pointer",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:1",
    "tag": "div",
    "text": "We",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.279991)",
      "top": "calc(var(--dea-h) * 0.051563)",
      "width": "calc(var(--dea-w) * 0.038889)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:2",
    "tag": "div",
    "text": "create",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.323741)",
      "top": "calc(var(--dea-h) * 0.051563)",
      "width": "calc(var(--dea-w) * 0.071528)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:3",
    "tag": "div",
    "text": "3D",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.40013)",
      "top": "calc(var(--dea-h) * 0.051563)",
      "width": "calc(var(--dea-w) * 0.033333)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:1>div:4",
    "tag": "div",
    "text": "visual",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.438325)",
      "top": "calc(var(--dea-h) * 0.051563)",
      "width": "calc(var(--dea-w) * 0.063194)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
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
      "top": "calc(var(--dea-h) * 0.051563)",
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
      "userSelect": "none",
      "WebkitUserSelect": "none",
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
      "top": "calc(var(--dea-h) * 0.095556)",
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
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:2>div:2",
    "tag": "div",
    "text": "interactive",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.327908)",
      "top": "calc(var(--dea-h) * 0.095556)",
      "width": "calc(var(--dea-w) * 0.116667)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:2>div:3",
    "tag": "div",
    "text": "web",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.449436)",
      "top": "calc(var(--dea-h) * 0.095556)",
      "width": "calc(var(--dea-w) * 0.048611)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:2>div:4",
    "tag": "div",
    "text": "experiences",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.502908)",
      "top": "calc(var(--dea-h) * 0.095556)",
      "width": "calc(var(--dea-w) * 0.136111)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:3>div:1",
    "tag": "div",
    "text": "that",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.279991)",
      "top": "calc(var(--dea-h) * 0.139549)",
      "width": "calc(var(--dea-w) * 0.045139)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:3>div:2",
    "tag": "div",
    "text": "help",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.329991)",
      "top": "calc(var(--dea-h) * 0.139549)",
      "width": "calc(var(--dea-w) * 0.048611)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:3>div:3",
    "tag": "div",
    "text": "brands",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.383464)",
      "top": "calc(var(--dea-h) * 0.139549)",
      "width": "calc(var(--dea-w) * 0.077083)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:3>div:4",
    "tag": "div",
    "text": "stand",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.465408)",
      "top": "calc(var(--dea-h) * 0.139549)",
      "width": "calc(var(--dea-w) * 0.063194)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>h1:1>div:3>div:5",
    "tag": "div",
    "text": "out",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.533464)",
      "top": "calc(var(--dea-h) * 0.139549)",
      "width": "calc(var(--dea-w) * 0.0375)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.04)",
      "fontWeight": "400",
      "letterSpacing": "normal",
      "lineHeight": "1.1",
      "color": "rgb(0, 0, 0)",
      "textTransform": "none",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>div:3>div:2>div:1",
    "tag": "div",
    "text": "SCROLL",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.451736)",
      "top": "calc(var(--dea-h) * 0.963021)",
      "width": "calc(var(--dea-w) * 0.038194)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.016)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>div:3>div:2>div:2",
    "tag": "div",
    "text": "TO",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.491319)",
      "top": "calc(var(--dea-h) * 0.963021)",
      "width": "calc(var(--dea-w) * 0.013889)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.016)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
      "whiteSpace": "pre"
    }
  },
  {
    "k": "body:2>div:2>div:2>div:1>div:1>div:1>div:3>div:2>div:3",
    "tag": "div",
    "text": "EXPLORE",
    "style": {
      "position": "absolute",
      "left": "calc(var(--dea-w) * 0.506597)",
      "top": "calc(var(--dea-h) * 0.963021)",
      "width": "calc(var(--dea-w) * 0.043056)",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "calc(var(--dea-h) * 0.016)",
      "fontWeight": "500",
      "letterSpacing": "normal",
      "lineHeight": "1.15",
      "color": "rgb(0, 0, 0)",
      "textTransform": "uppercase",
      "textAlign": "left",
      "userSelect": "none",
      "WebkitUserSelect": "none",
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
