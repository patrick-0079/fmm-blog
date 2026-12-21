import { useLayoutEffect, useRef } from "react";
import { defaultSkin } from "./skins.js";

export const blog = "https://blog.芙眠眠nemu.space";
export const space = "https://space.bilibili.com/3546844953054084";
const avatar = "https://i0.hdslb.com/bfs/face/b826b4351e29a60e7ed387f0a60496216065cde1.jpg@128w_128h_1c_1s.webp";

export function Icon({ name, extra = "" }) {
  return <svg className={("icon " + extra).trim()} aria-hidden="true"><use href={"#i-" + name}/></svg>;
}

export function isExternal(href) {
  return new URL(href, blog).origin !== new URL(blog).origin;
}

export function Link({ href, ...props }) {
  const target = isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return <a href={href} {...target} {...props}/>;
}

export function normalClick(event) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

function failed(img) {
  if (img.src.includes("/bfs/face/")) img.src = defaultSkin.images.portrait;
  else img.hidden = true;
}

export function RemoteImage({ src, ...props }) {
  return <img key={src} src={src} referrerPolicy="no-referrer" {...props}
    ref={img => { if (img?.complete && !img.naturalWidth) failed(img); }}
    onError={event => failed(event.currentTarget)}/>;
}

export function Avatar({ size, alt = "" }) {
  return <RemoteImage src={avatar} data-nemu-avatar="" alt={alt} width={size} height={size}/>;
}

export function CollectionCover({ title, icon, english, children }) {
  return <header className="collection-cover">
    <div className="section-head">
      <h1><Icon name={icon}/>{title}</h1>
      <i lang="en">{english}</i>
      <span className="heading-line"/>
    </div>
    <p>{children}</p>
  </header>;
}

export function Modal({ onClose, children, ...props }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  function backdrop(event) {
    if (event.target !== ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) onClose();
  }
  return <dialog {...props} ref={ref} onCancel={onClose} onClick={backdrop}>{children}</dialog>;
}
