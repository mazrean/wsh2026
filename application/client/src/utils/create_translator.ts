interface Translator {
  translate(text: string): Promise<string>;
  [Symbol.dispose](): void;
}

interface Params {
  sourceLanguage: string;
  targetLanguage: string;
}

export async function createTranslator(_params: Params): Promise<Translator> {
  return {
    async translate(text: string): Promise<string> {
      return text;
    },
    [Symbol.dispose](): void {},
  };
}
