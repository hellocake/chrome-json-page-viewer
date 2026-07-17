(() => {
  "use strict";

  const ROOT_ID = "__json_page_viewer_root__";

  const existing = document.getElementById(ROOT_ID);
  if (existing) {
    existing.querySelectorAll("details.json-container").forEach((node) => {
      node.open = true;
    });
    showToast("已展开全部节点");
    return { ok: true, reused: true };
  }

  const source = extractJsonSource();
  let data;

  try {
    data = JSON.parse(source);
  } catch (error) {
    showToast(`当前页面不是有效 JSON：${friendlyParseError(error)}`, true);
    return { ok: false, reason: "invalid-json" };
  }

  const formatted = JSON.stringify(data, null, 2);
  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.className = "jpv-app";

  const toolbar = buildToolbar(root, formatted);
  const content = document.createElement("main");
  content.className = "jpv-content";
  content.setAttribute("aria-label", "JSON 树形视图");

  const tree = document.createElement("div");
  tree.className = "jpv-tree";
  tree.appendChild(renderValue(data, null, 0, true));
  content.appendChild(tree);

  root.append(toolbar, content);

  document.documentElement.dataset.jsonPageViewer = "active";
  document.body.replaceChildren(root);
  document.title = `JSON Viewer · ${document.title || location.hostname}`;
  window.scrollTo(0, 0);

  return { ok: true, nodeCount: countNodes(data) };

  function extractJsonSource() {
    const body = document.body;
    if (!body) return "";

    const pre = body.children.length === 1 && body.firstElementChild?.tagName === "PRE"
      ? body.firstElementChild
      : null;

    return (pre?.textContent ?? body.textContent ?? "").replace(/^\uFEFF/, "").trim();
  }

  function friendlyParseError(error) {
    const message = error instanceof Error ? error.message : String(error);
    return message.replace(/^JSON\.parse:\s*/i, "");
  }

  function buildToolbar(app, formattedJson) {
    const bar = document.createElement("header");
    bar.className = "jpv-toolbar";

    const brand = document.createElement("div");
    brand.className = "jpv-brand";

    const logo = document.createElement("span");
    logo.className = "jpv-logo";
    logo.textContent = "{}";
    logo.setAttribute("aria-hidden", "true");

    const titleWrap = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = "JSON 页面格式化器";
    const subtitle = document.createElement("span");
    subtitle.textContent = `${countNodes(data).toLocaleString()} 个节点`;
    titleWrap.append(title, subtitle);
    brand.append(logo, titleWrap);

    const actions = document.createElement("div");
    actions.className = "jpv-actions";

    actions.append(
      makeButton("全部展开", "展开所有对象和数组", () => {
        app.querySelectorAll("details.json-container").forEach((node) => { node.open = true; });
        showToast("已展开全部节点");
      }),
      makeButton("全部折叠", "折叠所有对象和数组", () => {
        app.querySelectorAll("details.json-container").forEach((node, index) => {
          node.open = index === 0;
        });
        showToast("已折叠子节点");
      }),
      makeButton("复制 JSON", "复制格式化后的 JSON", async () => {
        try {
          await navigator.clipboard.writeText(formattedJson);
          showToast("已复制格式化后的 JSON");
        } catch {
          fallbackCopy(formattedJson);
          showToast("已复制格式化后的 JSON");
        }
      }),
      makeButton("恢复原页", "重新加载页面", () => location.reload())
    );

    bar.append(brand, actions);
    return bar;
  }

  function makeButton(text, title, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "jpv-button";
    button.textContent = text;
    button.title = title;
    button.addEventListener("click", onClick);
    return button;
  }

  function renderValue(value, key, depth, isLast) {
    if (value !== null && typeof value === "object") {
      return renderContainer(value, key, depth, isLast);
    }
    return renderPrimitive(value, key, depth, isLast);
  }

  function renderContainer(value, key, depth, isLast) {
    const isArray = Array.isArray(value);
    const entries = Object.entries(value);
    const opening = isArray ? "[" : "{";
    const closing = isArray ? "]" : "}";

    const details = document.createElement("details");
    details.className = "json-container";
    details.open = depth < 2;
    details.style.setProperty("--depth", String(depth));

    const summary = document.createElement("summary");
    summary.className = "json-line json-summary";

    appendKey(summary, key, depth);
    summary.appendChild(token(opening, "json-brace"));

    const collapsed = document.createElement("span");
    collapsed.className = "json-collapsed-preview";
    collapsed.textContent = ` … ${closing}${isLast ? "" : ","}`;
    summary.appendChild(collapsed);

    const count = document.createElement("span");
    count.className = "json-count";
    count.textContent = `${entries.length} ${isArray ? "项" : "个键"}`;
    summary.appendChild(count);

    const children = document.createElement("div");
    children.className = "json-children";

    entries.forEach(([childKey, childValue], index) => {
      const displayKey = isArray ? Number(childKey) : childKey;
      children.appendChild(renderValue(childValue, displayKey, depth + 1, index === entries.length - 1));
    });

    const close = document.createElement("div");
    close.className = "json-line json-close";
    close.style.setProperty("--depth", String(depth));
    close.appendChild(token(`${closing}${isLast ? "" : ","}`, "json-brace"));

    details.append(summary, children, close);
    return details;
  }

  function renderPrimitive(value, key, depth, isLast) {
    const line = document.createElement("div");
    line.className = "json-line json-primitive";
    line.style.setProperty("--depth", String(depth));

    appendKey(line, key, depth);

    let text;
    let className;

    if (value === null) {
      text = "null";
      className = "json-null";
    } else if (typeof value === "string") {
      text = JSON.stringify(value);
      className = "json-string";
    } else if (typeof value === "number") {
      text = String(value);
      className = "json-number";
    } else if (typeof value === "boolean") {
      text = String(value);
      className = "json-boolean";
    } else {
      text = JSON.stringify(value);
      className = "json-unknown";
    }

    line.appendChild(token(`${text}${isLast ? "" : ","}`, className));
    return line;
  }

  function appendKey(parent, key, depth) {
    if (key === null) return;

    if (typeof key === "number") {
      const index = token(`${key}: `, "json-index");
      index.title = `数组索引 ${key}`;
      parent.appendChild(index);
    } else {
      parent.appendChild(token(`${JSON.stringify(key)}: `, "json-key"));
    }
  }

  function token(text, className) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = text;
    return span;
  }

  function countNodes(value) {
    let count = 1;
    if (value !== null && typeof value === "object") {
      for (const child of Object.values(value)) count += countNodes(child);
    }
    return count;
  }

  function fallbackCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }

  function showToast(message, isError = false) {
    let toast = document.getElementById("__json_page_viewer_toast__");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "__json_page_viewer_toast__";
      document.documentElement.appendChild(toast);
    }
    toast.className = `jpv-toast${isError ? " is-error" : ""}`;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      toast.hidden = true;
    }, isError ? 4200 : 1800);
  }
})();
