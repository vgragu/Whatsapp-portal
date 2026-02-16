'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useState } from 'react';

interface BodyEditorProps {
  content: string;
  updateContent: (patch: { body?: string }) => void;
  addVariableToBody: () => void;
  error?: string;
  onEditorReady?: (editor: any) => void;
}

const MAX_LENGTH = 1024;

/** WhatsApp rule: {{n}} = 4 chars */
const calculateLength = (text: string) => {
  const variables = text.match(/{{\d+}}/g) || [];
  const withoutVars = text.replace(/{{\d+}}/g, '');
  return withoutVars.length + variables.length * 4;
};

export default function BodyEditor({
  content,
  updateContent,
  addVariableToBody,
  error,
  onEditorReady,
}: BodyEditorProps) {
  const [charCount, setCharCount] = useState(0);

  const editor = useEditor({
    extensions: [StarterKit],
    content,
    onUpdate: ({ editor }) => {
      const text = editor.getText();
      const length = calculateLength(text);

      if (length <= MAX_LENGTH) {
        setCharCount(length);
        updateContent({ body: editor.getHTML() });
      } else {
        editor.commands.undo(); // hard stop
      }
    },
  });

  // expose editor instance to parent
  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  // sync external updates
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content || '');
      setCharCount(calculateLength(editor.getText()));
    }
  }, [content, editor]);

  const remaining = MAX_LENGTH - charCount;
  const warn = remaining <= 100;

  return (
    <div className="border rounded p-4">
      <div className="flex justify-between items-center mb-2">
        <h4 className="font-semibold">Body</h4>
        <span
          className={`text-sm ${
            warn ? 'text-red-600' : 'text-gray-500'
          }`}
        >
          Used {charCount} / {MAX_LENGTH}
        </span>
      </div>

      <div className="border rounded min-h-[200px] max-h-[260px] overflow-y-auto p-2">
        <EditorContent editor={editor} />
      </div>

      {error && (
        <p className="text-red-500 text-sm mt-1">{error}</p>
      )}

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={addVariableToBody}
          disabled={remaining < 4}
          className="px-2 py-1 bg-[#3677E1] text-white rounded disabled:opacity-50"
        >
          + Add Variable
        </button>
      </div>
    </div>
  );
}
