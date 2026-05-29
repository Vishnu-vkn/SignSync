'use server';
import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const TranscribeInputSchema = z.object({
  sign: z.string().describe('A detected sign language letter.'),
  currentText: z.string().describe('The text transcribed so far.'),
});
export type TranscribeInput = z.infer<typeof TranscribeInputSchema>;

const TranscribeOutputSchema = z.object({
  transcription: z.string().describe('The updated transcription including the new sign.'),
});
export type TranscribeOutput = z.infer<typeof TranscribeOutputSchema>;

export async function transcribeSignLanguageToText(input: TranscribeInput): Promise<TranscribeOutput> {
  return transcribeFlow(input);
}

const prompt = ai.definePrompt({
  name: 'transcribeSignPrompt',
  input: {schema: TranscribeInputSchema},
  output: {schema: TranscribeOutputSchema},
  prompt: `You are an expert at transcribing fingerspelled words. You will receive the current transcribed text and a new sign (letter). Your task is to intelligently append the new letter to the text.

  - If the new sign is the same as the last character of the current text, do not append it, just return the current text.
  - Otherwise, append the new sign to the current text.
  - Do NOT add spaces. Word separation will be handled by a different process.

  Current Text: "{{currentText}}"
  New Sign: "{{sign}}"

  Return the updated transcription object.`,
});

const transcribeFlow = ai.defineFlow(
  {
    name: 'transcribeSignFlow',
    inputSchema: TranscribeInputSchema,
    outputSchema: TranscribeOutputSchema,
  },
  async (input) => {
    // Basic guard to prevent repeated letters and save an AI call
    if (input.currentText.endsWith(input.sign)) {
      return { transcription: input.currentText };
    }
    const { output } = await prompt(input);
    return output!;
  }
);
