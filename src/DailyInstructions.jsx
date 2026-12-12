const example = JSON.stringify({ title: "今晚的问候", author: "小树", date: "2026-12-12", text: "芙芙晚安！\n\n明天见。" }, null, 2);

export function DailyInstructions() {
  return <>
    <p><strong>用「给芙芙留言」技能</strong>　如果你的助手已启用 <code>submit-fufu-message</code>，试着说「我想给芙芙留言，标题是今晚的问候，署名小树，内容是芙芙晚安！」。它会整理文件、检查格式，带你在 GitHub 送审。整理好稿件后，仍需你确认提交。</p>
    <details className="submission-example">
      <summary>投稿示例</summary>
      <p>把路径里的「你的昵称-日期」换成自己的文件夹名，如 <code>小树-20261212</code>，每条留言用一个新文件夹。把下面整段复制到 <code>main.json</code>，换上标题、公开昵称、日期和留言。标题必填，写一行，最多 40 字。日期不能晚于北京时间今天。</p>
      <pre><code>{example}</code></pre>
      <p>想分享作品，可在 <code>"text"</code> 这一行前面加一行 <code>"work": "https://example.org/art",</code>，把网址换成公开的 HTTPS 链接。</p>
      <p>长文可以单独写在同目录的 <code>message.md</code>，此时把正文一行改成 <code>"text": ""</code>。</p>
      <p>配图放在同一目录，支持 PNG、JPEG、WebP 和 GIF，每张最多 25 MiB。只发图片时，保留标题、昵称、日期，把 <code>text</code> 留成空字符串即可。卡片会自动显示摘要，点「查看详情」就能看全文和配图。</p>
      <p>把所有文件保存到同一分支，检查只包含自己的留言，再点「Create pull request」提交到 <code>patrick-0079/fmm-blog</code> 的 <code>main</code>。看到 PR 编号后，等审核合并、网站更新就能看到留言。</p>
    </details>
  </>;
}
