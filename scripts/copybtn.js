chrome.runtime.onMessage.addListener(notify);

function getIssueId() {
  const searchParam = "selectedIssue=";
  let issueKey;

  if (document.URL.includes(searchParam)) {
    let match = document.URL.match(/selectedIssue=(.*?)(?=&|$)/);
    if (match) {
      issueKey = match[1];
      console.log(issueKey);
    } else {
      console.error("Failed to extract the 'selectedIssue' in the URL.");
    }
  } else {
    let match = document.title.match(/\[(.*?)\]/);
    if (match) {
      issueKey = match[1];
    } else {
      console.error("Failed to extract the issue key from the document title.");
    }
  }

  return issueKey;
}

// Jira liefert die Description als ADF-Objekt (oder null) - in Klartext umwandeln
function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  if (typeof node === 'object') {
    let text = node.text || '';
    if (node.content) {
      const sep = (node.type === 'paragraph' || node.type === 'heading' || node.type === 'blockquote') ? '\n' : '';
      text += sep + node.content.map(adfToText).join('');
    }
    return text;
  }
  return String(node);
}

function getIssueDataAndWriteToClipboard(issueId, formatOverride)
{
  const restCallForIssue = `${window.location.origin}/rest/api/3/issue/`;

  fetch(`${restCallForIssue}${issueId}`)
  .then((response) => response.json())
  .then((data) => {
    const issueKey = data['key'];
    const issueTitle = data['fields']['summary'];
    const issueDescription = adfToText(data['fields']['description']);
    const issueType = data['fields']['issuetype'].name;
    const issuePriority = data['fields']['priority']?.name ?? '';
    const issueStatus = data['fields']['status'].name;
    const issueReporter = data['fields']['reporter'].displayName;
    const issueAssignee = data['fields']['assignee'] ? data['fields']['assignee'].displayName : 'Unassigned';
    const issueUrl = `${window.location.origin}/browse/${issueId}`;

    storageGet(['format', 'presets', 'activePreset']).then(function (storageData) {
      let format = formatOverride;
      if (!format) {
        const presets = storageData.presets || [];
        const active = presets.find(function (p) { return p.name === storageData.activePreset; });
        format = (active && active.format) || storageData.format || '[{key}] {title}';
      }
      const outputText = format
        .replaceAll('{key}', issueKey)
        .replaceAll('{title}', issueTitle)
        .replaceAll('{description}', issueDescription)
        .replaceAll('{type}', issueType)
        .replaceAll('{priority}', issuePriority)
        .replaceAll('{status}', issueStatus)
        .replaceAll('{reporter}', issueReporter)
        .replaceAll('{assignee}', issueAssignee)
        .replaceAll('{url}', issueUrl)
      
        navigator.clipboard.writeText(outputText);
    });
  })
  .catch(function (err) {
    console.error('Jira Snippet: failed to fetch issue data', err);
  });
}

function notify(message)
{
  getIssueDataAndWriteToClipboard(message.issueId);
}

function showButtonFeedback(button, text) {
  const label = button.querySelector('.JiraSnippetLabel');
  if (label) {
    label.textContent = text;
    setTimeout(function () {
      label.textContent = 'Jira Snippet';
    }, 2000);
  }
}

function copyCurrentIssue(button, formatOverride, presetName) {
  const issueId = getIssueId();
  if (issueId == null) {
    showButtonFeedback(button, 'Error: No Issue id found!');
    return;
  }
  getIssueDataAndWriteToClipboard(issueId, formatOverride);
  showButtonFeedback(button, presetName ? ('Copied: ' + presetName) : 'Text has been copied!');
}

function addPresetMenuItem(menu, name, format, isActive) {
  const item = document.createElement('button');
  item.className = 'JiraSnippetMenuItem' + (isActive ? ' active' : '');
  item.textContent = name;
  item.onclick = function (e) {
    e.stopPropagation();
    menu.style.display = 'none';
    storageSet({ activePreset: name === 'Default' ? null : name });
    const btn = document.getElementById('CopyBtnJiraId');
    copyCurrentIssue(btn, name === 'Default' ? undefined : format, name);
  };
  menu.appendChild(item);
}

function togglePresetMenu(menu) {
  if (menu.style.display === 'none') {
    // Fixiert am Button positionieren - Jiras Header clippt absolute Menues (overflow: hidden)
    const wrap = menu.parentElement;
    const rect = wrap.getBoundingClientRect();
    menu.style.left = rect.left + 'px';
    menu.style.top = (rect.bottom + 2) + 'px';
    storageGet(['format', 'presets', 'activePreset']).then(function (data) {
      menu.innerHTML = '';
      addPresetMenuItem(menu, 'Default', data.format || '[{key}] {title}', !data.activePreset);
      (data.presets || []).forEach(function (p) {
        addPresetMenuItem(menu, p.name, p.format, p.name === data.activePreset);
      });
      const settingsItem = document.createElement('button');
      settingsItem.className = 'JiraSnippetMenuItem JiraSnippetMenuSettings';
      settingsItem.textContent = '⚙ Settings / presets…';
      settingsItem.onclick = function (e) {
        e.stopPropagation();
        menu.style.display = 'none';
        // window.open mit moz-extension://-URL wird im Content-Script blockiert,
        // deshalb oeffnet der Background-Script das Tab
        chrome.runtime.sendMessage({ openSettings: true });
      };
      menu.appendChild(settingsItem);
      menu.style.display = 'block';
    });
  } else {
    menu.style.display = 'none';
  }
}

// Dropdown schliesst sich bei Klick ausserhalb
document.addEventListener('click', function (e) {
  const menu = document.querySelector('.JiraSnippetMenu');
  if (menu && menu.style.display === 'block' && !menu.parentElement.contains(e.target)) {
    menu.style.display = 'none';
  }
});

function createButton(anchor) {
  const wrap = document.createElement('span');
  wrap.className = 'JiraSnippetWrap';

  const button = document.createElement("button");
  button.id = "CopyBtnJiraId";
  button.className = "CopyBtnForJira";

  const label = document.createElement('span');
  label.className = 'JiraSnippetLabel';
  label.textContent = 'Jira Snippet';

  const caret = document.createElement('span');
  caret.textContent = '▾';
  caret.className = 'JiraSnippetCaret';
  caret.title = 'Copy with preset…';

  button.appendChild(label);
  button.appendChild(caret);

  const menu = document.createElement('div');
  menu.className = 'JiraSnippetMenu';
  menu.style.display = 'none';

  wrap.appendChild(button);
  wrap.appendChild(menu);

  // Insert directly after the anchor instead of appendChild, so the button
  // keeps a stable position even when Jira re-renders sibling elements.
  anchor.insertAdjacentElement('afterend', wrap);

  button.onclick = function (e) {
    if (e.target === caret) {
      e.stopPropagation();
      togglePresetMenu(menu);
      return;
    }
    copyCurrentIssue(button);
  };
}

function findButtonAnchor() {
  // Prefer stable data-testid attributes (current Jira Cloud issue view).
  // Jira regenerates its hashed CSS class names on frontend updates, which
  // is what made the button disappear after the last Jira update.
  // Bevorzugt die Breadcrumb-/Issue-Key-Zeile unter dem Titel, damit der
  // Button neben den Aktions-Icons (+/Zahnrad) sitzt statt rechts vom Titel.
  var breadcrumb = document.querySelector('[data-testid="issue.views.issue-base.foundation.breadcrumbs.breadcrumb-current-issue-container"]');
  if (breadcrumb) {
    return breadcrumb;
  }

  var heading = document.querySelector('[data-testid="issue.views.issue-base.foundation.summary.heading"]');
  if (heading) {
    return heading;
  }

  var header = document.querySelector('[data-testid="issue.views.issue-base.context.header"]') ??
               document.querySelector('[data-testid="issue-views-issue-header"]');
  if (header) {
    return header;
  }

  // Fallback: legacy hashed CSS classes (older Jira builds).
  return document.getElementsByClassName('gn0msi-0 cqZBrb')[0] ??
         document.getElementsByClassName('_otyr1y44 _ca0q1y44 _u5f3idpf _n3td1y44 _19bvidpf _1e0c116y')[0] ??
         document.getElementsByClassName('_otyr1b66 _1yt4swc3 _1e0c116y')[0] ??
         document.getElementsByClassName('_otyr1b66 _19pk1b66 _ca0q1b66 _u5f3idpf _n3td1b66 _19bvidpf _1e0c116y')[0] ??
         document.getElementsByClassName('css-1pjflpu')[0];
}

function ensureButton() {
  var anchor = findButtonAnchor();
  if (!anchor) {
    // Jira renders asynchronously - keep observing until the header exists.
    return;
  }
  var buttons = document.querySelectorAll('#CopyBtnJiraId');
  if (buttons.length > 1) {
    // Jira re-rendered the header and kept a stale copy - remove duplicates.
    for (var i = 1; i < buttons.length; i++) {
      buttons[i].remove();
    }
  }
  if (buttons.length === 1) {
    // Re-attach the existing button if Jira moved/re-rendered its container,
    // instead of creating a new one (keeps the click handler alive).
    if (buttons[0].previousElementSibling !== anchor && buttons[0].parentElement !== anchor.parentElement) {
      anchor.insertAdjacentElement('afterend', buttons[0]);
    }
    return;
  }
  createButton(anchor);
}

var buttonCheckScheduled = false;
var observer = new MutationObserver(function (mutations, me) {
  // Jira's DOM mutates constantly - throttle the selector checks.
  if (buttonCheckScheduled) {
    return;
  }
  buttonCheckScheduled = true;
  setTimeout(function () {
    buttonCheckScheduled = false;
    ensureButton();
  }, 150);
});

observer.observe(document, {
  childList: true,
  subtree: true
});

