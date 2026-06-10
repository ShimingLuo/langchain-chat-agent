import { useState, useCallback, useRef, useEffect } from "react";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: string;
  placeholder?: string;
}

const JS_KEYWORDS = [
  'function', 'const', 'let', 'var', 'if', 'else', 'for', 'while', 'return',
  'class', 'extends', 'new', 'this', 'async', 'await', 'try', 'catch', 'throw',
  'true', 'false', 'null', 'undefined', 'NaN', 'Infinity', 'typeof', 'instanceof',
  'import', 'export', 'from', 'default', 'as', 'type', 'interface', 'enum'
];

const JS_GLOBALS = [
  'console', 'document', 'window', 'Array', 'Object', 'String', 'Number', 'Boolean',
  'Math', 'Date', 'JSON', 'parseInt', 'parseFloat', 'isNaN', 'isFinite',
  'Promise', 'Map', 'Set', 'WeakMap', 'WeakSet'
];

const JS_METHODS = [
  'toString', 'valueOf', 'push', 'pop', 'shift', 'unshift', 'slice', 'splice',
  'map', 'filter', 'reduce', 'forEach', 'indexOf', 'includes', 'split', 'join',
  'substring', 'substr', 'toLowerCase', 'toUpperCase', 'trim', 'replace',
  'concat', 'find', 'findIndex', 'every', 'some', 'sort', 'reverse', 'keys',
  'values', 'entries', 'hasOwnProperty', 'call', 'apply', 'bind'
];

function highlightSyntax(code: string): string {
  let highlighted = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  highlighted = highlighted.replace(
    /(\/\/.*$)/gm,
    '<span style="color: #6a9955;">$1</span>'
  );

  highlighted = highlighted.replace(
    /(["'`])((?:\\.|[^\\])*?)\1/g,
    '<span style="color: #ce9178;">$1$2$1</span>'
  );

  highlighted = highlighted.replace(
    /\b(\d+\.?\d*)\b/g,
    '<span style="color: #b5cea8;">$1</span>'
  );

  const allKeywords = [...JS_KEYWORDS, ...JS_GLOBALS, ...JS_METHODS];
  const keywordRegex = new RegExp(`\\b(${allKeywords.join('|')})\\b`, 'g');
  highlighted = highlighted.replace(
    keywordRegex,
    (match) => {
      if (JS_KEYWORDS.includes(match)) {
        return `<span style="color: #569cd6;">${match}</span>`;
      } else if (JS_GLOBALS.includes(match)) {
        return `<span style="color: #4ec9b0;">${match}</span>`;
      } else {
        return `<span style="color: #dcdcaa;">${match}</span>`;
      }
    }
  );

  highlighted = highlighted.replace(
    /\b([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?=\()/g,
    '<span style="color: #dcdcaa;">$1</span>'
  );

  return highlighted;
}

export default function CodeEditor({ value, onChange, language = 'javascript', placeholder }: CodeEditorProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);

  const allSuggestions = [...JS_KEYWORDS, ...JS_GLOBALS, ...JS_METHODS];

  const getWordBeforeCursor = useCallback((text: string, cursorPos: number): string => {
    const beforeCursor = text.substring(0, cursorPos);
    const match = beforeCursor.match(/[a-zA-Z_$][a-zA-Z0-9_$]*$/);
    return match ? match[0] : '';
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions && suggestions.length > 0) {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex((prev) => Math.min(prev + 1, suggestions.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case 'Tab':
        case 'Enter':
          e.preventDefault();
          if (selectedIndex >= 0) {
            const word = getWordBeforeCursor(value, editorRef.current?.selectionStart || 0);
            const cursorPos = editorRef.current?.selectionStart || 0;
            const newValue = value.substring(0, cursorPos - word.length) + suggestions[selectedIndex] + value.substring(cursorPos);
            onChange(newValue);
            setShowSuggestions(false);
            setSelectedIndex(-1);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setShowSuggestions(false);
          setSelectedIndex(-1);
          break;
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const cursorPos = editorRef.current?.selectionStart || 0;
      const newValue = value.substring(0, cursorPos) + '  ' + value.substring(cursorPos);
      onChange(newValue);
    }
  }, [showSuggestions, suggestions, selectedIndex, value, onChange, getWordBeforeCursor]);

  const handleInput = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);

    const cursorPos = editorRef.current?.selectionStart || 0;
    const word = getWordBeforeCursor(newValue, cursorPos);

    if (word.length > 0) {
      const filtered = allSuggestions.filter(s => 
        s.toLowerCase().startsWith(word.toLowerCase()) && s !== word
      );
      if (filtered.length > 0) {
        setSuggestions(filtered);
        setShowSuggestions(true);
        setSelectedIndex(0);
      } else {
        setShowSuggestions(false);
      }
    } else {
      setShowSuggestions(false);
    }
  }, [onChange, getWordBeforeCursor]);

  useEffect(() => {
    const textarea = editorRef.current;
    const highlightEl = highlightRef.current;

    const syncScroll = () => {
      if (textarea && highlightEl) {
        highlightEl.scrollTop = textarea.scrollTop;
        highlightEl.scrollLeft = textarea.scrollLeft;
      }
    };

    textarea?.addEventListener('scroll', syncScroll);
    return () => textarea?.removeEventListener('scroll', syncScroll);
  }, []);

  return (
    <div className="code-editor-wrapper">
      <div className="code-editor-container">
        <pre 
          ref={highlightRef}
          className="code-highlight"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: highlightSyntax(value || ' ') }}
        />
        <textarea
          ref={editorRef}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          spellCheck={false}
          className="code-textarea"
        />
      </div>
      
      {showSuggestions && suggestions.length > 0 && (
        <div className="code-suggestions">
          {suggestions.map((suggestion, index) => (
            <div
              key={suggestion}
              className={`suggestion-item ${index === selectedIndex ? 'selected' : ''}`}
              onClick={() => {
                const word = getWordBeforeCursor(value, editorRef.current?.selectionStart || 0);
                const cursorPos = editorRef.current?.selectionStart || 0;
                const newValue = value.substring(0, cursorPos - word.length) + suggestion + value.substring(cursorPos);
                onChange(newValue);
                setShowSuggestions(false);
                setSelectedIndex(-1);
              }}
            >
              <span className="suggestion-icon">
                {JS_KEYWORDS.includes(suggestion) ? '📌' : JS_GLOBALS.includes(suggestion) ? '🌐' : '⚡'}
              </span>
              <span className="suggestion-text">{suggestion}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}