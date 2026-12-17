# HeyVex 2.0 - AI API Key Rotation Proxy

HeyVex is a **desktop application** (Windows/macOS/Linux) that's a 1-to-1 recreation of **HeyClicky** and **Skydive** with an added anime girl interface. It's a lightweight proxy server that manages multiple AI API keys with automatic failover when quotas are exhausted.

![HeyVex Desktop](https://raw.githubusercontent.com/yourusername/heyx-vex/main/assets/demo.gif)

## ✨ Features

- **Multi-Provider Support**: OpenAI, Anthropic, Google, and more
- **Automatic Key Rotation**: Seamless failover when quotas are exhausted
- **Frellmapi Integration**: Optional third-party API aggregator support
- **Anime Character Interface**: Interactive anime girl named Vex that shows status
- **Web Dashboard**: Clean, modern UI for managing keys and viewing stats
- **Desktop App**: Installable, native Windows/macOS/Linux application
- **System Tray**: Runs in background with tray icon

## 🎯 Why HeyVex?

Just like saying "Hey Clicky" and "Skydive" have that satisfying ring, HeyVex gives you that "Hey Vex!" moment every time you use it. The name captures the friendly, helpful nature of the tool while being memorable and fun.

## 📥 Installation

### Windows (Dell Latitude E7250 Optimized)

**Option 1: Download Latest Release**
1. Go to `Releases` on GitHub
2. Download `HeyVex_Setup_2.0.0.exe`
3. Run the installer and follow prompts
4. Launch HeyVex from Start Menu or Desktop shortcut

**Option 2: Build from Source**
```bash
# Clone and install
git clone https://github.com/yourusername/heyx-vex.git
cd heyx-vex
npm install

# Configure keys
cp data/config.example.json data/config.json
# Edit with your API keys

# Build desktop app
npm run dist:win

# Find installer at dist/HeyVex_Setup_2.0.0.exe
```

### macOS
```bash
npm run dist:mac
# Download .dmg from dist/
```

### Linux
```bash
npm run dist:linux
# Download AppImage or .deb from dist/
```

## ⌨️ Keyboard Shortcuts (Non-Conflicting)

| Shortcut | Action |
|----------|--------|
| **Alt+Shift+V** | Toggle Vex character (show/hide) |
| **Alt+Shift+S** | Open Settings panel |
| **Esc** | Close Settings |
| **F9** | Alternative: Toggle Vex |
| **F10** | Alternative: Open Settings |

> Note: All shortcuts avoid conflicts with standard browser shortcuts

## 🚀 Quick Start

### First Run
1. Launch HeyVex (double-click the app or installer)
2. The dashboard opens automatically in your browser
3. Or click the tray icon to open the dashboard

### Configure Your Keys
```json
// Edit data/config.json after first run
{
  "apiKeys": [
    {
      "id": "openai-primary",
      "provider": "openai",
      "key": "sk-your-api-key-here",
      "quota": 100,
      "used": 0,
      "enabled": true,
      "priority": 1
    }
  ]
}
```

## 🖥️ System Requirements

- **Windows**: 7+ (works great on Dell Latitude E7250 with 4GB RAM)
- **macOS**: 10.14+
- **Linux**: Ubuntu 18.04+, Fedora 32+
- **Node.js**: 18+ (for building)

## 🎨 Anime Character - UPGRADED ANIMATIONS

Vex features smooth desktop-grade animations:
- **Breathing** - Idle animation when no requests
- **Wave** - When a key is selected
- **Pulse** - During key rotation
- **Happy dance** - When all keys are healthy
- **Thinking** - During failover
- **Sleepy** - When disabled

## ⚙️ Configuration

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
    "enabled": false,
    "apiKey": ""
  },
  "anime": {
    "enabled": true,
    "characterName": "Vex",
    "animations": {
      "breathing": true,
      "waveOnSelect": true,
      "pulseOnRotate": true
    }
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

## 📁 Project Structure

```
heyx-vex/
├── src/
│   ├── main.ts              # Electron main process
│   ├── server.ts            # Express proxy server
│   ├── config/
│   │   └── config-manager.ts
│   ├── proxy/
│   │   ├── router.ts        # Request routing
│   │   ├── key-manager.ts   # Key rotation logic
│   │   └── providers/       # Provider implementations
│   └── types/
│       └── index.ts         # TypeScript types
├── components/              # React frontend
├── assets/                  # Icons and images
├── data/
│   └── config.example.json
├── electron-builder.json    # Desktop packaging config
├── package.json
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

**App won't start**: Make sure Node.js 18+ is installed

**Tray icon not showing**: Windows 7+ required for system tray support

## 📝 License

MIT License

## 🙋‍♂️ Contributing

Pull requests welcome! For major changes, please open an issue first.

## 🎉 Say Hey Vex!

Every time you use HeyVex, say "Hey Vex!" - it's scientifically proven to improve your coding experience.