import { useEffect, useRef, useState } from "react";
import { Icon } from "../shared.jsx";
import { cards, formats, fonts, drawCard, illustration, loadArt } from "./card.js";

const initial = {
  recipient: "芙眠眠", message: "圣诞快乐！\n愿今夜的雪，\n落进你的好梦里。", sender: "",
  style: "night", font: "wenkai", format: "landscape",
};

function Choices({ title, values, name, draft, update }) {
  return <fieldset className={"choice-" + name}>
    <legend>{title}</legend>
    <div>{Object.entries(values).map(([id, value]) =>
      <button key={id} type="button" aria-pressed={draft[name] === id} onClick={() => update(name, id)}>
        {name === "style" && <img src={illustration} style={{ objectPosition: value.column * 50 + "% center" }} alt=""/>}
        {value.name || value}
      </button>)}</div>
  </fieldset>;
}

export function CardEditor() {
  const [draft, setDraft] = useState(initial);
  const [result, setResult] = useState({});
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const preview = useRef(null);
  const editor = useRef(null);
  const pending = result.draft !== draft;
  const update = (name, value) => {
    setSaveError("");
    setDraft(old => ({ ...old, [name]: value }));
  };
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      entry.target.toggleAttribute("data-editing", entry.isIntersecting);
    });
    observer.observe(editor.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let active = true;
    loadArt(draft).then(([art, family]) => {
      if (active) setResult({ draft, error: drawCard(preview.current, draft, art, family) });
    }).catch(() => {
      if (active) setResult({ draft, error: "卡面或字体未能加载，原稿已保留。", failed: true });
    });
    return () => { active = false; };
  }, [draft, retry]);

  async function download() {
    setSaving(true);
    setSaveError("");
    try {
      const file = await new Promise(resolve => preview.current.toBlob(resolve, "image/png"));
      if (!file) throw new Error();
      const link = document.createElement("a");
      link.download = "2026圣诞特辑-" + cards[draft.style].name + "-" + formats[draft.format] + ".png";
      link.href = URL.createObjectURL(file);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch {
      setSaveError("图片生成失败，请重试。");
    } finally {
      setSaving(false);
    }
  }

  return <section id="christmas-editor" ref={editor} aria-labelledby="card-title">
    <div className="card-workshop wrap">
      <header>
        <i lang="en">Christmas Post Office</i>
        <h2 id="card-title">写一张圣诞贺卡</h2>
        <p>写给芙芙、朋友，或明年的自己。文字和图片只在本机处理。</p>
      </header>
      <div className="card-proof">
        <div className="proof-paper">
          <canvas ref={preview} className={draft.format} hidden={!!result.error}
            aria-label={formats[draft.format] + "预览"} role="img"/>
          {result.error && <p>{result.error}</p>}
        </div>
        <span>{cards[draft.style].name}　·　{fonts[draft.font]}　·　{draft.format === "portrait" ? "1350 × 1800" : "1800 × 1200"} px</span>
      </div>
      <div className="card-fields">
        <Choices title="卡面" values={cards} name="style" {...{ draft, update }}/>
        <Choices title="版式" values={formats} name="format" {...{ draft, update }}/>
        <Choices title="字体" values={fonts} name="font" {...{ draft, update }}/>
        <div className="name-fields">
          <label>收件人 <small>选填</small><input value={draft.recipient} onChange={e => update("recipient", e.target.value)}/></label>
          <label>署名 <small>选填</small><input value={draft.sender} onChange={e => update("sender", e.target.value)}/></label>
        </div>
        <label>祝福正文<textarea rows="4" value={draft.message} onChange={e => update("message", e.target.value)}/></label>
        <div role="status">{pending ? "正在准备卡面和字体…" : result.error || saveError}
          {!pending && result.failed && <button type="button" onClick={() => { setResult({}); setRetry(n => n + 1); }}>重新加载</button>}
        </div>
        <button type="button" className="season-button" disabled={pending || !!result.error || saving} onClick={download}>
          <Icon name="download"/>{saving ? "正在生成图片…" : "保存为 PNG 图片"}
        </button>
      </div>
    </div>
    <div className="workshop-back"><a href="#top">↑ 回到圣诞树</a><a href="/">返回首页</a></div>
  </section>;
}
