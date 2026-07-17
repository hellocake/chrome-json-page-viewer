chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;

  const url = tab.url || "";
  const blocked = /^(chrome|edge|about|devtools|view-source):/i.test(url) ||
    url.startsWith("https://chromewebstore.google.com/");

  if (blocked) {
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#B3261E" });
    await chrome.action.setBadgeText({ tabId: tab.id, text: "×" });
    setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: "" }), 1800);
    return;
  }

  try {
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ["viewer.css"]
    });

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["viewer.js"]
    });

    const result = results?.[0]?.result;
    if (result?.ok) {
      await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#137333" });
      await chrome.action.setBadgeText({ tabId: tab.id, text: "✓" });
    } else {
      await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#B3261E" });
      await chrome.action.setBadgeText({ tabId: tab.id, text: "JSON?" });
    }
  } catch (error) {
    console.error("JSON 页面格式化失败：", error);
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: "#B3261E" });
    await chrome.action.setBadgeText({ tabId: tab.id, text: "×" });
  }

  setTimeout(() => chrome.action.setBadgeText({ tabId: tab.id, text: "" }), 1800);
});
