import express from "express";
import { z } from "zod";
import { messagingApi } from "@line/bot-sdk";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";

const PORT = Number(process.env.PORT || 8080);
const LINE_CHANNEL_ACCESS_TOKEN =
  process.env.LINE_CHANNEL_ACCESS_TOKEN || process.env.CHANNEL_ACCESS_TOKEN || "";
const OPENTHAI_OCR_URL =
  process.env.OPENTHAI_OCR_URL ||
  "https://bank-buddy-ocr-604527644.asia-southeast1.run.app/ocr";
const MCP_API_KEY = process.env.MCP_API_KEY || "";
const DEFAULT_DESTINATION_ID = process.env.DESTINATION_USER_ID || "";

function getLineClient() {
  if (!LINE_CHANNEL_ACCESS_TOKEN) {
    throw new Error("LINE_CHANNEL_ACCESS_TOKEN is not configured on the server");
  }
  return new messagingApi.MessagingApiClient({
    channelAccessToken: LINE_CHANNEL_ACCESS_TOKEN,
  });
}

async function callOpenThaiOcr(imageBytes) {
  const res = await fetch(OPENTHAI_OCR_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "User-Agent": "LINE-Bot-MCP/1.0",
    },
    body: new Uint8Array(imageBytes),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenThai OCR HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  return await res.json();
}

function createMcpServer() {
  const server = new McpServer({
    name: "line-bot-mcp-server",
    version: "1.0.0",
  });

  // 1. Push text message to LINE user or group
  server.tool(
    "push_text_message",
    "Push a plain text message to a LINE user, group, or room via LINE Messaging API",
    {
      to: z.string().optional().describe("Target LINE userId, groupId, or roomId (optional if DESTINATION_USER_ID env is set)"),
      text: z.string().min(1).describe("Text message content to send"),
    },
    async ({ to, text }) => {
      const target = to || DEFAULT_DESTINATION_ID;
      if (!target) {
        return {
          isError: true,
          content: [{ type: "text", text: "Missing 'to' target ID and DESTINATION_USER_ID is not set." }],
        };
      }
      const client = getLineClient();
      const result = await client.pushMessage({
        to: target,
        messages: [{ type: "text", text }],
      });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: true, to: target, result }) }],
      };
    }
  );

  // 2. Push Flex Message to LINE user or group
  server.tool(
    "push_flex_message",
    "Push a LINE Flex Message (rich card JSON) to a LINE user, group, or room",
    {
      to: z.string().optional().describe("Target LINE userId, groupId, or roomId"),
      altText: z.string().min(1).describe("Fallback text shown in notifications"),
      contents: z.record(z.any()).describe("LINE Flex Message container JSON (type: 'bubble' or 'carousel')"),
    },
    async ({ to, altText, contents }) => {
      const target = to || DEFAULT_DESTINATION_ID;
      if (!target) {
        return {
          isError: true,
          content: [{ type: "text", text: "Missing 'to' target ID and DESTINATION_USER_ID is not set." }],
        };
      }
      const client = getLineClient();
      const result = await client.pushMessage({
        to: target,
        messages: [{ type: "flex", altText, contents }],
      });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: true, to: target, result }) }],
      };
    }
  );

  // 3. Broadcast text message
  server.tool(
    "broadcast_text_message",
    "Broadcast a plain text message to all followers of the LINE Official Account",
    {
      text: z.string().min(1).describe("Text message to broadcast"),
    },
    async ({ text }) => {
      const client = getLineClient();
      const result = await client.broadcast({
        messages: [{ type: "text", text }],
      });
      return {
        content: [{ type: "text", text: JSON.stringify({ success: true, result }) }],
      };
    }
  );

  // 4. Get LINE user profile
  server.tool(
    "get_profile",
    "Get a LINE user's displayName, userId, pictureUrl, and statusMessage",
    {
      userId: z.string().min(1).describe("LINE userId"),
    },
    async ({ userId }) => {
      const client = getLineClient();
      const profile = await client.getProfile(userId);
      return {
        content: [{ type: "text", text: JSON.stringify(profile, null, 2) }],
      };
    }
  );

  // 5. Get LINE group member profile
  server.tool(
    "get_group_member_profile",
    "Get a member's profile inside a specific LINE group",
    {
      groupId: z.string().min(1).describe("LINE groupId"),
      userId: z.string().min(1).describe("LINE userId"),
    },
    async ({ groupId, userId }) => {
      const client = getLineClient();
      const profile = await client.getGroupMemberProfile(groupId, userId);
      return {
        content: [{ type: "text", text: JSON.stringify(profile, null, 2) }],
      };
    }
  );

  // 6. Run OpenThai 2.1 OCR on a base64-encoded image
  server.tool(
    "ocr_image_base64",
    "Extract Thai/English text and structured line JSON from a base64-encoded image using OpenThai 2.1 OCR on Cloud Run",
    {
      image_base64: z.string().min(1).describe("Base64-encoded image (with or without data URI prefix)"),
    },
    async ({ image_base64 }) => {
      const cleanB64 = image_base64.includes(",") ? image_base64.split(",", 2)[1] : image_base64;
      const bytes = Buffer.from(cleanB64, "base64");
      const ocrJson = await callOpenThaiOcr(bytes);
      return {
        content: [{ type: "text", text: JSON.stringify(ocrJson, null, 2) }],
      };
    }
  );

  // 7. Download image from LINE messageId and run OpenThai 2.1 OCR in one step
  server.tool(
    "ocr_line_message_image",
    "Download an image sent in LINE chat by messageId and extract text as JSON using OpenThai 2.1 OCR",
    {
      messageId: z.string().min(1).describe("LINE messageId of the image message"),
    },
    async ({ messageId }) => {
      if (!LINE_CHANNEL_ACCESS_TOKEN) {
        return {
          isError: true,
          content: [{ type: "text", text: "LINE_CHANNEL_ACCESS_TOKEN is not configured." }],
        };
      }
      const lineRes = await fetch(
        `https://api-data.line.me/v2/bot/message/${encodeURIComponent(messageId)}/content`,
        {
          headers: { Authorization: `Bearer ${LINE_CHANNEL_ACCESS_TOKEN}` },
          signal: AbortSignal.timeout(15000),
        }
      );
      if (!lineRes.ok) {
        return {
          isError: true,
          content: [{ type: "text", text: `Failed to download LINE content: HTTP ${lineRes.status}` }],
        };
      }
      const imgBuffer = Buffer.from(await lineRes.arrayBuffer());
      const ocrJson = await callOpenThaiOcr(imgBuffer);
      return {
        content: [{ type: "text", text: JSON.stringify(ocrJson, null, 2) }],
      };
    }
  );

  return server;
}

const app = express();
app.use(express.json({ limit: "15mb" }));

// Optional API key middleware when MCP_API_KEY is configured
function checkAuth(req, res, next) {
  if (!MCP_API_KEY) return next();
  const auth = req.headers.authorization || "";
  const apiKey = req.headers["x-api-key"] || "";
  if (auth === `Bearer ${MCP_API_KEY}` || apiKey === MCP_API_KEY) {
    return next();
  }
  return res.status(401).json({ error: "Unauthorized: Invalid or missing MCP_API_KEY" });
}

app.get(["/", "/health"], (_req, res) => {
  res.json({
    status: "ok",
    service: "line-bot-mcp-server",
    transports: ["streamable-http (/mcp)", "sse (/sse, /messages)"],
    lineTokenConfigured: Boolean(LINE_CHANNEL_ACCESS_TOKEN),
    ocrEndpoint: OPENTHAI_OCR_URL,
  });
});

// Streamable HTTP MCP Endpoint (Stateless for Cloud Run horizontal scaling)
app.post("/mcp", checkAuth, async (req, res) => {
  try {
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("[LINE-MCP] /mcp error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: String(err?.message || err) });
    }
  }
});

app.get("/mcp", checkAuth, (_req, res) => {
  res.status(405).json({ error: "Method Not Allowed. Use POST /mcp for stateless Streamable HTTP, or GET /sse for SSE." });
});

// Legacy SSE MCP Endpoints
const sseTransports = new Map();

app.get("/sse", checkAuth, async (_req, res) => {
  const server = createMcpServer();
  const transport = new SSEServerTransport("/messages", res);
  sseTransports.set(transport.sessionId, { transport, server });
  res.on("close", () => {
    sseTransports.delete(transport.sessionId);
    server.close().catch(() => {});
  });
  await server.connect(transport);
});

app.post("/messages", checkAuth, async (req, res) => {
  const sessionId = String(req.query.sessionId || "");
  const entry = sseTransports.get(sessionId);
  if (!entry) {
    return res.status(404).json({ error: "Unknown or expired SSE sessionId" });
  }
  await entry.transport.handlePostMessage(req, res, req.body);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[LINE-MCP] Listening on http://0.0.0.0:${PORT}`);
});
