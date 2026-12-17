# HeyVex - AI API Key Rotation Proxy

HeyVex is a 1-to-1 recreation of **HeyClicky** and **Skydive** with an added anime girl interface. It's a lightweight proxy server that manages multiple AI API keys with automatic failover when quotas are exhausted.

![HeyVex Demo](https://raw.githubusercontent.com/yourusername/heyx-vex/main/assets/demo.gif)

## ✨ Features

- **Multi-Provider Support**: OpenAI, Anthropic, Google, and more
- **Automatic Key Rotation**: Seamless failover when quotas are exhausted
- **Frellmapi Integration**: Optional third-party API aggregator support
- **Anime Character Interface**: Interactive anime girl named Vex that shows status
- **Web Dashboard**: Clean, modern UI for managing keys and viewing stats
- **Standalone**: Runs locally on your PC - no external dependencies

## 🎯 Why HeyVex?

Just like saying "Hey Clicky" and "Skydive" have that satisfying ring, HeyVex gives you that "Hey Vex!" moment every time you use it. The name captures the friendly, helpful nature of the tool while being memorable and fun.

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| **Alt+Shift+V** | Toggle Vex character visibility |
| **Alt+Shift+S** | Open Settings |
| **Esc** | Close Settings |
| **F9** | Alternative: Toggle Vex (without mouse) |
| **F10** | Alternative: Open Settings |

> Note: All keyboard shortcuts avoid conflicts with standard browser shortcuts (Ctrl+C, Ctrl+V, Ctrl+S, etc.)

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ or npm
- Your OpenAI/Anthropic/Google API keys

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/heyx-vex.git
cd heyx-vex

# Install dependencies
npm install

# Configure your API keys
cp data/config.example.json data/config.json
# Edit data/config.json with your API keys

# Start the server
npm run start
```

### Usage

Once running, you can use the proxy at `http://localhost:8080`:

#### OpenAI Requests
```bash
curl -X POST http://localhost:8080/openai/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-4", "messages": [{"role": "user", "content": "Hello!"}]}'
```

#### Anthropic Requests
```bash
curl -X POST http://localhost:8080/anthropic/v1/messages \
  -H "Content-Type: application/json" \
  -d '{"model": "claude-3-opus-20240229", "messages": [{"role": "user", "content": "Hello!"}]}'
```

#### Google/Gemini Requests
```bash
curl -X POST http://localhost:8080/google/models/gemini-pro:generateContent \
  -H "Content-Type: application/json" \
  -d '{"contents": [{"role": "user", "parts": [{"text": "Hello!"}]}]}'
```

## 📊 Web Dashboard

Access the web dashboard at `http://localhost:8080` (after starting the server) to:

- View key health status
- Manage API keys
- Configure failover settings
- Toggle Frellmapi integration
- Customize the anime character

## 🔧 Configuration

### config.json Structure

```json
{
  "apiKeys": [
    {
      "id": "unique-key-id",
      "provider": "openai",
      "key": "sk-your-api-key",
      "quota": 100,
      "used": 0,
      "enabled": true,
      "priority": 1
    }
  ],
  "providers": {
    "openai": { "enabled": true, "baseUrl": "..." },
    "anthropic": { "enabled": true, "baseUrl": "..." },
    "google": { "enabled": true, "baseUrl": "..." }
  },
  "frellmapi": {
    "enabled": true,
    "apiKey": "your-frellmapi-key"
  },
  "anime": {
    "enabled": true,
    "characterName": "Vex"
  },
  "failover": {
    "autoRotate": true,
    "retryAttempts": 3,
    "fallbackDelayMs": 100
  }
}
```

## 🏃‍♂️ How It Works

1. **Request Routing**: The proxy intercepts requests to `/openai`, `/anthropic`, or `/google`
2. **Key Selection**: Uses rotation algorithm to pick the next available key
3. **Quota Monitoring**: Tracks usage and marks exhausted keys
4. **Automatic Failover**: When a key hits its quota, silently switches to the next one
5. **Frellmapi Fallback**: If all local keys are exhausted, falls back to Frellmapi (optional)

## 🎨 Anime Character

The anime girl character "Vex" provides visual feedback:
- **Happy**: All keys are healthy
- **Excited**: Some keys healthy, some exhausted
- **Thinking**: Multiple keys exhausted, checking alternatives
- **Sleepy**: Character is disabled

Vex appears in the top-right corner of the dashboard and can be toggled with **Alt+Shift+V**.

## 📁 Project Structure

```
heyx-vex/
├── src/
│   ├── server.ts              # Express server
│   ├── config/
│   │   └── config-manager.ts  # Configuration handling
│   ├── proxy/
│   │   ├── router.ts          # Request routing
│   │   ├── key-manager.ts     # Key rotation logic
│   │   └── providers/         # Provider implementations
│   └── types/
│       └── index.ts           # TypeScript types
├── components/                # React frontend
├── data/
│   └── config.example.json    # Example configuration
├── public/
│   └── index.html
└── README.md
```

## 🔌 Adding More Providers

To add a new AI provider:

1. Create a new provider class in `src/proxy/providers/`
2. Register it in the router
3. Add the provider config to your `config.json`

## 🐛 Troubleshooting

**No keys available error**: Make sure you've added valid API keys in `data/config.json`

**Rate limited**: Check the dashboard to see which keys are exhausted

**Connection refused**: Make sure the server is running on port 8080

## 📝 License

MIT License

## 🙋‍♂️ Contributing

Pull requests welcome! For major changes, please open an issue first.

## 🎉 Say Hey Vex!

Every time you use HeyVex, say "Hey Vex!" - it's scientifically proven to improve your coding experience.