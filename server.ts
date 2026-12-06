/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

async function startServer() {
  const app = express();
  app.set("trust proxy", 2);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/weather", async (req, res): Promise<any> => {
    try {
      const { location } = req.body || {};
      if (!location || typeof location !== "string") {
        return res.status(400).json({ error: "Missing location parameter." });
      }

      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `What is the current weather in ${location}? Provide a concise description of the current weather conditions (e.g., temperature, precipitation, cloud cover, special phenomena). Do not include forecasts, just the current state. If the location does not exist, interpret the user's request creatively to provide a fictional weather condition.`,
        config: {
          tools: [{ googleSearch: {} }],
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        } as any,
      });

      const chunks = (response as any).candidates?.[0]?.groundingMetadata?.groundingChunks;
      const sources: Array<{ domain: string; uri: string }> = [];
      if (chunks) {
        for (const chunk of chunks) {
          const uri = chunk?.web?.uri;
          if (uri) {
            try {
              sources.push({ domain: new URL(uri).hostname.replace(/^www\./, ""), uri });
            } catch {
              // ignore malformed URIs
            }
          }
        }
      }

      return res.json({
        weather: response.text || "Unknown weather conditions.",
        sources,
      });
    } catch (error: any) {
      console.error("[Backend] Error fetching weather:", error);
      return res.status(500).json({ error: error.message || "Failed to fetch weather." });
    }
  });

  app.post("/api/generate", async (req, res): Promise<any> => {
    try {
      const { location, specific_view, weather, aspect_ratio } = req.body || {};
      if (!location || !specific_view) {
        return res.status(400).json({ error: "Location and Specific View are required." });
      }

      const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "API key is not configured. Please add your GEMINI_API_KEY in Settings > Secrets.",
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const jsonData = {
        location,
        specific_view,
        weather: weather || "Clear skies",
        aspect_ratio: aspect_ratio || "16:9",
      };

      const config = {
        imageConfig: {
          aspectRatio: jsonData.aspect_ratio,
          imageSize: "1K",
        },
        responseModalities: ["IMAGE", "TEXT"],
      };

      const contents = [
        {
          role: "user",
          parts: [
            {
              text: `Generate a photorealistic window view poster based on the following JSON data:

              ${JSON.stringify(jsonData)}.

              - Use Image Search to search for an image of the specified place. Use keywords to search for the place.
              - Keep the location and the view as close to the real reference as possible.
              - If the location or view is unrealistic or fictional, create a composition blending both the location and the view into a single scene.
              - Choose ONE specific image for the location and ONE specific image for the view to work with, don't use multiple images. 
              - Choose an an appropriate window frame style for the location, keep the view consistent to the aspect ratio, rather than creating a collage.
              - Reason about how current the time of day, and the weather each affect the view, and add details to the scene.
              - Create an image which includes location name text, and a brief summary of the weather, using graphic design that matches the theme. Don't add any other text.`,
            },
          ],
        },
      ];

      const response = await ai.models.generateContentStream({
        model: "gemini-3.1-flash-image-preview",
        config: config as any,
        contents,
      });

      let generatedImage = "";
      for await (const chunk of response) {
        if (!chunk.candidates || !chunk.candidates[0].content || !chunk.candidates[0].content.parts) {
          continue;
        }
        for (const part of chunk.candidates[0].content.parts) {
          if (part.inlineData) {
            const mimeType = part.inlineData.mimeType || "image/png";
            const data = part.inlineData.data;
            generatedImage = `data:${mimeType};base64,${data}`;
          }
        }
      }

      if (!generatedImage) {
        return res.status(500).json({ error: "No image was returned by the model." });
      }

      return res.json({ imageUrl: generatedImage });
    } catch (error: any) {
      console.error("[Backend] Error generating window seat image:", error);
      return res.status(500).json({ error: error.message || "Failed to generate image." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(["/server.cjs", "/server.cjs.map"], (_req: any, res: any) => res.status(404).end());
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Backend] Server running on http://localhost:${PORT}`);
  });
}

startServer();
