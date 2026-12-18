# dsh-delete-chat

[![ci](https://github.com/abangbang/dsh-delete-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/abangbang/dsh-delete-chat/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![dsh](https://img.shields.io/badge/dsh-0.2.1--rc.2-555)

**Delete a DSH conversation you no longer need.**

DSH's built-in **Archive** only hides a conversation; its files stay on your computer. This plugin lets you actually delete conversations while keeping a safety net: **Delete first moves the whole conversation into the plugin's own Trash, where you can restore it at any time. Files leave your computer only when you confirm Delete permanently.**

English | [中文](README.zh-CN.md)

## What it does

- **Delete with a way back**: choose **Delete chat** in a conversation's menu. Its files move to the Trash instead of being destroyed.
- **A full Trash page**: **Trash** in the sidebar's panel list shows how many conversations it holds. Open it to search, select several items, restore them, delete them permanently or empty the Trash.
- **Clear confirmation first**: every action opens a dialog stating how many conversations are involved, how much space will be freed and whether it can be undone. Amber confirms a restore; red confirms a deletion.
- **Look, don't touch**: **Session details** in a conversation's menu inspects that conversation. **On-disk sessions** at the top of the Trash page lists every conversation on disk, with **Details** for each row.
- **Speaks your language**: follows DSH's language, Chinese or English.

## Install

In DSH, just ask:

> Install https://github.com/abangbang/dsh-delete-chat

Then **restart DSH**. Refreshing the page is not enough to load a new plugin.

## Uninstall

Open DSH's **plugin manager**, remove `dsh-delete-chat`, then **restart DSH**.

Before uninstalling, restore anything you want to keep from the Trash. Removing the plugin does not empty the Trash for you.

## How to use it

| What you want | What to click | What happens |
|---|---|---|
| **Delete a conversation** | **⋯** beside a conversation on the left → **Delete chat** → confirm | It leaves the list and any answer being generated stops. The files moved to the Trash and can be restored. The Trash number in the sidebar and any open Trash list update immediately. |
| **Get it back** | Sidebar **panel list** → **Trash** → tick the items → **Restore** → confirm with the amber button | The files return to their original place and the conversation returns to its workspace list immediately, with no restart or refresh. The Trash list and sidebar number update with it. |
| **Delete for good** | In the Trash, tick items → **Delete permanently**; or **Empty trash** → confirm with the red button | Permanently removed from disk. **This cannot be undone.** The dialog states the item count and space freed. |
| **Just look** | Conversation **⋯** → **Session details**; or at the top of the Trash page → **On-disk sessions** → **Details** | Shows whether it is on disk, whether it is running, its size and location. Nothing is changed. |

Deleting, restoring, deleting permanently or emptying the Trash updates the interface automatically. An already-open Trash page needs no **Refresh**; that button is only for re-reading the Trash on disk by hand.

The Trash is the plugin's own holding area, normally `.dsh/session-trash` in your home directory.

## Good to know

- **This is not your system recycle bin.** Deleting the `session-trash` folder yourself in a file manager bypasses every confirmation and permanently removes what it holds.
- **Permanent deletion leaves other data alone.** Chat attachments, subagent conversations and forked child conversations are not deleted with it.

## License

[MIT](LICENSE). Third-party code: install only from a source you trust.
