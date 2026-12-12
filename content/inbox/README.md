# 给芙芙投稿

想说一句晚安、写一封信，或者分享自己的画和视频，都可以通过 GitHub Pull Request 寄来。

## 日常留言

日常留言板只展示大家主动投来的内容，不从 B 站动态或评论区摘录。

1. 登录 GitHub，打开[日常留言投稿入口](https://github.com/patrick-0079/fmm-blog/new/main?filename=content/guestbook/你的昵称-日期/main.json)。如果提示先创建自己的副本（Fork），按网页提示继续。
2. 每条留言用自己的文件夹，文件夹里要有 `main.json`。在上面的小框填写 `content/guestbook/小树-20261212/main.json`。把「你的昵称-日期」换成自己的昵称和日期。若页面不方便改文件夹名，从[空白新建页](https://github.com/patrick-0079/fmm-blog/new/main)填写完整路径。重名时给文件夹加序号，例如 `小树-20261212-2`。
3. 复制下面整段到大框里，换上自己的标题、昵称、日期和留言。标题 `title` 必填，写一行，最多 40 字。日期用 `年-月-日`，月份和日各写两位，填北京时间今天或更早。正文要分段，可以用 `\n\n` 隔开。

   ```json
   {
     "title": "今晚的问候",
     "author": "小树",
     "date": "2026-12-12",
     "text": "芙芙晚安！\n\n明天见。"
   }
   ```

   留言板会自动从正文生成摘要，保留完整正文即可。点击「查看详情」可读全文、看图和打开作品。引号用英文双引号，正文里遇到英文双引号写成 `\"`。`url` 可用来附上自己发布的原动态的公开 HTTPS 链接。若同时填 `url` 和 `work`，详情只显示原动态链接。

   想分享作品时也可以复制下面这份。换成别人无需登录就能打开的作品网址。只分享作品时，把最后一行的留言文字换成空引号 `""`。

   ```json
   {
     "title": "我画的芙芙",
     "author": "小树",
     "date": "2026-12-12",
     "work": "https://example.org/my-drawing",
     "text": "这是我画的芙芙。"
   }
   ```

4. 点「保存修改」（Commit changes…）。有图片或单独的正文文件时，先按下面的步骤补齐。[新建文件说明](https://docs.github.com/zh/repositories/working-with-files/managing-files/creating-new-files)
5. 确认改动只包含自己的留言文件夹。点「创建投稿」（Create pull request），送到 `patrick-0079/fmm-blog` 的 `main`。标题可写「日常留言板投稿 · 小树」。确认状态为 Open 且有编号，保留投稿页网址。[从个人副本提交 PR](https://docs.github.com/zh/pull-requests/how-tos/create-pull-requests/creating-a-pull-request-from-a-fork)

如果你使用的助手已启用[给芙芙留言](../../skills/submit-fufu-message/SKILL.md)技能，告诉它标题、公开昵称、留言和要附的图片或作品。也可以让它帮你拟标题。它会准备可复制的稿件，陪你确认文件和送审步骤。整理稿件不会自动发布。

### 给留言配图或加链接

保存 `main.json` 后，在自己副本中打开刚才保存的那份修改，找到 `main.json` 所在的文件夹。点「添加文件」（Add file），再点「上传文件」（Upload files），选中要分享的图片，确认保存到同一份修改。图片支持 PNG、JPG、WebP 和 GIF，每张最多 25 MiB。上传的图片会显示在留言里。按钮位置可参考 [GitHub 网页上传说明](https://docs.github.com/zh/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)。

只发图片或单独写长信时，`main.json` 可只填下面三项。记得在同一文件夹上传图片或添加非空的 `message.md`，否则留言没有内容。

```json
{
  "title": "送给芙芙的粉色围巾",
  "author": "小树",
  "date": "2026-12-12"
}
```

正文支持常用 Markdown。正文写在 `text` 和 `message.md` 其中一处。下面这段可以直接放在 `message.md`，配套的 `drawing.webp` 与它放在同一目录。若写在 `text` 中，换行要写成 `\n`。

```markdown
**芙芙晚安！**

[这是我的相关作品](https://example.org/my-drawing)

![粉色围巾的芙芙](drawing.webp)
```

示例中的 `drawing.webp` 换成你上传的实际文件名，方括号里写图片描述。这样可以指定图片出现在正文的哪一段。也可以填一个公开的 HTTPS 图片地址。只想附图片时，上传文件就能显示。

## 活动祝福

打开[活动信册](https://blog.芙眠眠nemu.space/letters/#albums)里对应的一本，点「我也想留言」查看该册的 `.txt` 路径。第一行填公开昵称，第二行填日期，接着写正文。可以在末尾独立一行附上一个公开的 HTTPS 作品链接。只分享作品时，把网址写在第三行。保存后送审，标题中写明活动名。

## 公开范围与撤回

即使 PR 未合并，你的 GitHub 账号、正文、图片和提交记录也会公开。请只分享自己有权公开的内容，避免留下真实姓名、联系方式等隐私。审核合并并更新网站后，留言就会出现在对应位置。

如需[更正或撤回](https://github.com/patrick-0079/fmm-blog/issues/new)，请提供页面链接和公开署名，不必重复原文。网站撤下内容后，公开 PR 和提交历史仍可能保留记录。
