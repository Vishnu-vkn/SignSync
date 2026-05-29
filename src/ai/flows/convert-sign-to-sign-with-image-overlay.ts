'use server';
import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { SIGN_LANGUAGES, SignLanguage } from '@/lib/constants';

const ConvertInputSchema = z.object({
  text: z.string().describe('The text to convert into sign language images.'),
  targetLanguage: z.string().describe('The target sign language for the images.'),
});
export type ConvertInput = z.infer<typeof ConvertInputSchema>;

const ConvertOutputSchema = z.object({
  signs: z.array(z.string()).describe('An array of sign characters corresponding to the text.'),
});
export type ConvertOutput = z.infer<typeof ConvertOutputSchema>;


export async function convertSignToSignWithImageOverlay(input: ConvertInput): Promise<ConvertOutput> {
  return convertFlow(input);
}

const prompt = ai.definePrompt({
  name: 'convertTextToSignsPrompt',
  input: {schema: ConvertInputSchema},
  output: {schema: ConvertOutputSchema},
  prompt: `You are a sign language expert. Convert the following text into a sequence of individual sign language letters for {{targetLanguage}}.
  
  Text: "{{text}}"

  Return an array of characters representing the signs. For example, for "HELLO", you should return ["H", "E", "L", "L", "O"].
  Only return the array of characters.`,
});

const convertFlow = ai.defineFlow(
  {
    name: 'convertTextToSignsFlow',
    inputSchema: ConvertInputSchema,
    outputSchema: ConvertOutputSchema,
  },
  async (input) => {
      const {output} = await prompt(input);
      return output!;
  }
);
