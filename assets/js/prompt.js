/*
 * The homepage prompt, modelled on daps (https://github.com/ddoffy/daps).
 * Paths come from Jekyll through #prompt-paths. Output is built with
 * textContent only, so nothing typed here is ever parsed as HTML.
 */
(function () {
  'use strict';

  var form = document.getElementById('prompt-form');
  var input = document.getElementById('prompt-input');
  var log = document.getElementById('prompt-log');
  var hints = document.getElementById('prompt-hints');
  var status = document.getElementById('prompt-status');
  var paths = JSON.parse(document.getElementById('prompt-paths').textContent);

  /* ---- Output ---- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text) { node.textContent = text; }
    return node;
  }

  function link(url, text, lang) {
    var a = el('a', '', text);
    a.href = url;
    if (lang) { a.lang = lang; }
    return a;
  }

  /* A line is a list of strings and nodes. */
  function line(parts, className) {
    var p = el('p', className);
    parts.forEach(function (part) {
      p.appendChild(typeof part === 'string' ? document.createTextNode(part) : part);
    });
    return p;
  }

  function row(item, detail) {
    var parts = [link(item.url, item.title, item.lang), ' ', el('span', 'note', detail || item.note)];
    if (item.lang === 'vi') { parts.push(' ', el('span', 'lang-label', 'Vietnamese')); }
    return line(parts);
  }

  /* ---- Paths ---- */

  function leaf(path) {
    return path.slice(path.lastIndexOf('/') + 1);
  }

  function find(name) {
    var wanted = name.toLowerCase().replace(/(.)\/+$/, '$1');
    return paths.filter(function (item) {
      return item.path === wanted || leaf(item.path) === wanted;
    })[0];
  }

  function children(path) {
    return paths.filter(function (item) { return item.path.indexOf(path + '/') === 0; });
  }

  /* Like daps: an exact directory descends into its children, anything else completes the last segment. */
  function completePath(text) {
    var prefix = children(text).length ? text + '/' : text;
    var depth = prefix.split('/').length;
    return paths.map(function (item) { return item.path; }).filter(function (path) {
      return path.indexOf(prefix) === 0 && path.split('/').length === depth;
    });
  }

  /* ---- Commands ---- */

  var commands = {
    about: { help: 'Who runs this site', run: function () {
      return [line([link('/about/', 'About'), ' ', el('span', 'note', 'experience, skills and education')])];
    } },
    clear: { help: 'Clear the output', run: function () {
      log.textContent = '';
      return [];
    } },
    contact: { help: 'Email, GitHub and LinkedIn', run: function () {
      /* Copied from the page, because Cloudflare rewrites the email link and decodes it there. */
      return Array.prototype.map.call(document.querySelectorAll('#contact a'), function (a) {
        var mail = a.href.indexOf('mailto:') === 0;
        return line([link(a.href, mail ? a.href.slice(7) : a.textContent)]);
      });
    } },
    help: { help: 'List the commands', run: function () {
      return Object.keys(commands).map(function (name) {
        var command = commands[name];
        return line([el('span', 'cmd', name + (command.args ? ' ' + command.args : '')), ' ', el('span', 'note', command.help)], 'row');
      }).concat(line(['A path such as /projects shows what is there. Up and Down recall earlier commands.']));
    } },
    open: { help: 'Go to a page, post or project', args: '<name>', options: function (text) {
      if (text.charAt(0) === '/') { return completePath(text); }
      return paths.map(function (item) { return leaf(item.path); }).filter(function (name) {
        return name.indexOf(text) === 0;
      });
    }, run: function (name) {
      if (!name) { return [line(['Usage: open <name>, for example open ' + leaf(paths[paths.length - 2].path)])]; }
      var item = find(name);
      if (!item) { return [line(['Nothing here is called \'' + name + '\'. Try posts or projects for the names.'], 'error')]; }
      window.location.href = item.url;
      return [line(['Opening ', link(item.url, item.path)])];
    } },
    posts: { help: 'List the posts', run: function () {
      return children('/posts').map(function (item) { return row(item); });
    } },
    projects: { help: 'List the projects', run: function () {
      return children('/projects').map(function (item) {
        /* The first sentence is enough here. /projects/<name> prints the rest. */
        var p = row(item, item.text.split('. ')[0].replace(/\.$/, '') + '.');
        p.className = 'row';
        return p;
      });
    } },
    theme: { help: 'Set the colour theme', args: 'dark|light|auto', options: function (text) {
      return ['auto', 'dark', 'light'].filter(function (name) { return name.indexOf(text) === 0; });
    }, run: function (text) {
      var name = text.toLowerCase();
      if (['auto', 'dark', 'light'].indexOf(name) >= 0) {
        window.siteTheme.set(name);
      } else if (name) {
        return [line(['No theme \'' + name + '\'. Use theme dark, theme light or theme auto.'], 'error')];
      }
      return [line(['Theme: ' + window.siteTheme.stored()])];
    } }
  };

  function isCommand(name) {
    return Object.prototype.hasOwnProperty.call(commands, name);
  }

  /* Like daps: a bare path prints what it holds. */
  function show(path) {
    if (path === '/') {
      return paths.filter(function (item) { return item.path.split('/').length === 2; })
        .map(function (item) { return row(item); });
    }
    var item = find(path);
    if (!item) { return [line(['No path \'' + path + '\'. Press Tab after / to list the paths.'], 'error')]; }
    var below = children(item.path);
    return below.length ? below.map(function (child) { return row(child); }) : [row(item, item.text)];
  }

  function unknown(name) {
    var near = Object.keys(commands).filter(function (command) {
      return command.slice(0, 2) === name.slice(0, 2).toLowerCase();
    })[0];
    var item = find(name);
    var hint = item ? 'Did you mean open ' + name + '?' : near ? 'Did you mean ' + near + '?' : 'Type help for the list.';
    return [line(['Unknown command \'' + name + '\'. ' + hint], 'error')];
  }

  function run(text) {
    var words = text.trim().split(/\s+/);
    var name = words[0].toLowerCase();
    var rest = words.slice(1).join(' ');
    var output = name.charAt(0) === '/' ? show(name) : isCommand(name) ? commands[name].run(rest) : unknown(words[0]);
    if (output.length) {
      var entry = el('div', 'entry');
      entry.appendChild(line([el('span', 'ps', '>> '), text.trim()], 'typed'));
      output.forEach(function (node) { entry.appendChild(node); });
      log.appendChild(entry);
    }
    remember(text.trim());
    input.value = '';
    refresh();
    hints.scrollIntoView({ block: 'nearest' });
  }

  /* ---- Completion ---- */

  /* Every completion is a whole input line. */
  function complete(text) {
    var typed = text.toLowerCase().replace(/^\s+/, '');
    var space = typed.indexOf(' ');
    if (space < 0) {
      if (typed.charAt(0) === '/') { return completePath(typed); }
      return Object.keys(commands).filter(function (name) { return name.indexOf(typed) === 0; })
        .map(function (name) { return commands[name].args ? name + ' ' : name; });
    }
    var name = typed.slice(0, space);
    if (!isCommand(name) || !commands[name].options) { return []; }
    return commands[name].options(typed.slice(space + 1).trim()).map(function (option) { return name + ' ' + option; });
  }

  function commonPrefix(items) {
    return items.reduce(function (prefix, item) {
      while (item.indexOf(prefix) !== 0) { prefix = prefix.slice(0, -1); }
      return prefix;
    });
  }

  function label(item) {
    return item.trim().split(' ').pop();
  }

  function refresh() {
    var items = complete(input.value);
    hints.textContent = '';
    items.forEach(function (item) {
      var button = el('button', '', label(item));
      button.type = 'button';
      button.tabIndex = -1;
      button.value = item;
      hints.appendChild(button);
    });
    if (!items.length) { hints.appendChild(el('span', 'note', 'No completions')); }
  }

  /*
   * Tab is taken only when it does something: it extends the line, or lists the
   * choices once. Otherwise the browser moves the focus, so nobody is trapped.
   */
  var listedFor = null;

  function onTab(event) {
    var items = input.value.trim() ? complete(input.value) : [];
    if (!items.length) { return; }
    var next = commonPrefix(items);
    if (next.length > input.value.length) {
      event.preventDefault();
      input.value = next;
      refresh();
      status.textContent = next;
    } else if (items.length > 1 && listedFor !== input.value) {
      event.preventDefault();
      listedFor = input.value;
      status.textContent = items.length + ' completions: ' + items.map(label).join(', ');
    }
  }

  /* ---- History, kept for the tab so that it survives Back ---- */

  var history = [];
  try { history = JSON.parse(sessionStorage.getItem('prompt-history')) || []; } catch (e) { /* Storage is blocked. */ }
  var position = history.length;
  var draft = '';

  function remember(text) {
    if (history[history.length - 1] !== text) { history.push(text); }
    history = history.slice(-50);
    position = history.length;
    try { sessionStorage.setItem('prompt-history', JSON.stringify(history)); } catch (e) { /* Storage is blocked. */ }
  }

  function recall(step) {
    var next = position + step;
    if (next < 0 || next > history.length) { return; }
    if (position === history.length) { draft = input.value; }
    position = next;
    input.value = position === history.length ? draft : history[position];
    refresh();
  }

  /* ---- Events ---- */

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (input.value.trim()) { run(input.value); }
  });

  input.addEventListener('input', function () {
    listedFor = null;
    refresh();
  });

  input.addEventListener('keydown', function (event) {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) { return; }
    if (event.key === 'Tab') {
      onTab(event);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      recall(event.key === 'ArrowUp' ? -1 : 1);
    } else if (event.key === 'Escape') {
      input.blur();
    }
  });

  /* Tapping a completion works without a keyboard. Keep the focus where it was. */
  hints.addEventListener('mousedown', function (event) { event.preventDefault(); });
  hints.addEventListener('click', function (event) {
    if (event.target.tagName !== 'BUTTON') { return; }
    var item = event.target.value;
    if (item.slice(-1) === ' ') {
      input.value = item;
      refresh();
    } else {
      run(item);
    }
  });

  refresh();
})();
