document.addEventListener('DOMContentLoaded', function () {

  function loadSettings() {
    storageGet(['format', 'presets', 'activePreset']).then(function (data) {
      if (data.format) {
        document.getElementById('format').value = data.format;
      }
      renderPresets(data.presets || [], data.activePreset);
    });
  }

  function renderPresets(presets, activePreset) {
    const container = document.getElementById('presets');
    container.innerHTML = '';
    presets.forEach(function (p) {
      container.appendChild(createPresetRow(p.name, p.format, p.name === activePreset));
    });
  }

  function createPresetRow(name, format, isDefault) {
    const row = document.createElement('div');
    row.className = 'preset-row';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'preset-default';
    radio.className = 'preset-default-radio';
    radio.title = 'Use as default (main button)';
    radio.checked = !!isDefault;

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'input preset-name';
    nameInput.placeholder = 'Preset name (e.g. Key only)';
    nameInput.value = name || '';

    const formatInput = document.createElement('input');
    formatInput.type = 'text';
    formatInput.className = 'input preset-format';
    formatInput.placeholder = '[{key}] {title}';
    formatInput.value = format || '';

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'preset-delete';
    del.textContent = '✕';
    del.title = 'Delete preset';
    del.onclick = function () { row.remove(); };

    row.appendChild(radio);
    row.appendChild(nameInput);
    row.appendChild(formatInput);
    row.appendChild(del);
    return row;
  }

  document.getElementById('add-preset').addEventListener('click', function () {
    document.getElementById('presets').appendChild(createPresetRow('', ''));
  });

  document.addEventListener('click', function (ev) {
    if (ev.target == document.getElementById('save')) {
      const format = document.getElementById('format').value;
      const presets = [];
      let activePreset = null;
      document.querySelectorAll('.preset-row').forEach(function (row) {
        const name = row.querySelector('.preset-name').value.trim();
        const fmt = row.querySelector('.preset-format').value;
        if (name && fmt) {
          presets.push({ name: name, format: fmt });
          if (row.querySelector('.preset-default-radio').checked) {
            activePreset = name;
          }
        }
      });
      storageSet({ format: format, presets: presets, activePreset: activePreset }).then(function () {
        alert('Settings saved successfully.');
      });
    }
  });

  loadSettings();
});
