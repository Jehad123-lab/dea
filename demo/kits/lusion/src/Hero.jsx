// The first screen's text, placed where the site placed it (read from the live page at 1440×900).
// ✔ text, fonts, sizes, weights, colours and positions. ≈ units: viewport-relative absolute placement, not the site's own flex/grid.
const items = [
  {
    "k": "body:2>div:2>header:1>div:1>div:4>button:3",
    "tag": "div",
    "text": "",
    "style": {
      "position": "absolute",
      "left": "77.49vw",
      "top": "5.64vh",
      "width": "9.33vw",
      "height": "4.98vh",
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
      "left": "85.03vw",
      "top": "7.91vh",
      "width": "0.27vw",
      "height": "0.44vh",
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
      "left": "87.89vw",
      "top": "5.82vh",
      "width": "7.11vw",
      "height": "4.98vh",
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
      "left": "93.51vw",
      "top": "8.06vh",
      "width": "0.3vw",
      "height": "0.49vh",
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
      "left": "93.04vw",
      "top": "8.06vh",
      "width": "0.3vw",
      "height": "0.49vh",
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
      "left": "5vw",
      "top": "6.53vh",
      "width": "8.33vw",
      "height": "2.64vh",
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
      "left": "79.07vw",
      "top": "7.23vh",
      "width": "5.07vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 0.97vw)",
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
      "left": "89.47vw",
      "top": "7.37vh",
      "width": "2.85vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 0.97vw)",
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
      "left": "28vw",
      "top": "5.66vh",
      "width": "3.89vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 2.5vw)",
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
      "left": "32.37vw",
      "top": "5.82vh",
      "width": "7.17vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 2.5vw)",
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
      "left": "40vw",
      "top": "6.04vh",
      "width": "3.36vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 2.5vw)",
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
      "left": "43.81vw",
      "top": "6.27vh",
      "width": "6.36vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 2.5vw)",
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
      "left": "50.64vw",
      "top": "6.67vh",
      "width": "12.22vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 2.5vw)",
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
      "left": "28vw",
      "top": "11.53vh",
      "width": "4.31vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 2.5vw)",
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
      "left": "45.2vw",
      "top": "96.31vh",
      "width": "3.77vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 1vw)",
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
      "left": "49.15vw",
      "top": "96.33vh",
      "width": "1.35vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 1vw)",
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
      "left": "50.84vw",
      "top": "96.38vh",
      "width": "3.95vw",
      "margin": "0",
      "fontFamily": "Aeonik",
      "fontSize": "max(10px, 1vw)",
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
const sceneCss = "html, body { background: rgb(255, 255, 255); }";


export default function Hero() {
  return (
    <>
    <section style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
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
