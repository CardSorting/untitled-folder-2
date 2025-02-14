import express, { Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';

interface TextContent {
  type: 'text';
  text: string;
}

function isTextContent(content: any): content is TextContent {
  return content && content.type === 'text' && typeof content.text === 'string';
}

const router = express.Router();

router.post('/chat', async (req: Request, res: Response) => {
  // Initialize Anthropic client
  const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY
  });

  try {
    console.log('Received chat request:', req.body);
    const { message } = req.body;

    if (!message) {
      console.log('Missing required message in request body');
      return res.status(400).json({ 
        error: 'Message is required',
        details: 'The request body must include a message field'
      });
    }

    console.log('Sending message to Claude:', message);
    const response = await anthropic.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: message
        }
      ]
    });

    console.log('Received response from Claude:', response);
    
    if (!response.content || response.content.length === 0) {
      console.error('Empty content array in Claude response');
      return res.status(500).json({
        error: 'Invalid response from Claude',
        details: 'Response content array is empty'
      });
    }

    const content = response.content[0];
    if (!isTextContent(content)) {
      console.error('Invalid content type in Claude response:', content);
      return res.status(500).json({
        error: 'Invalid response from Claude',
        details: 'Response content is not in text format'
      });
    }

    const responseText = content.text.trim();
    console.log('Sending response to client:', responseText);
    res.json({ response: responseText });
  } catch (error) {
    console.error('Anthropic API error:', error);
    let errorMessage = 'Unknown error occurred';
    let errorDetails = '';

    if (error instanceof Error) {
      errorMessage = error.message;
      errorDetails = error.stack || '';
    }

    res.status(500).json({ 
      error: 'Failed to get response from Claude',
      message: errorMessage,
      details: errorDetails
    });
  }
});

export { router };
