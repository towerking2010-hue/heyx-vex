# HeyVex Project Structure

## Project Overview
HeyVex - AI API key rotation proxy with anime girl interface
- Multi-provider support (OpenAI, Anthropic, Google, etc.)
- Automatic failover when quotas are exhausted
- Frellmapi integration
- Standalone desktop experience
- 1-to-1 recreation of HeyClicky and Skydive

## Project Name Options (Your Choice):
- **heyx-vex** - Direct (username/repo)
- **hey-vex** - Shorter
- **vex-proxy** - Descriptive
- **ai-key-manager** - Feature-focused

## Repository Structure
```
heyx-vex/
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts
│   ├── proxy/
│   │   ├── index.ts
│   │   ├── providers/
│   │   │   ├── openai.ts
│   │   │   ├── anthropic.ts
│   │   │   ├── google.ts
│   │   │   └── frellmapi.ts
│   │   ├── key-manager.ts
│   │   └── router.ts
│   ├── config/
│   │   └── config-manager.ts
│   ├── types/
│   │   └── index.ts
│   └── server.ts
├── server/
│   ├── api/
│   │   ├── key.ts
│   │   ├── proxy.ts
│   │   └── health.ts
│   └── types.ts
├── public/
│   ├── index.html
│   └── assets/
│       ├── vex-anime.svg
│       └── favicon.ico
├── components/
│   ├── Dashboard.vue
│   ├── KeyManager.vue
│   ├── Settings.vue
│   └── AnimeCharacter.vue
├── styles/
│   └── global.css
└── data/
    └── config.json
```

## Key Features to Implement

### 1. API Key Management System
- Multi-key rotation with queue
- Automatic failover
- Quota tracking per key
- Health status monitoring

### 2. Provider Abstraction Layer
- OpenAI endpoint proxy
- Anthropic endpoint proxy
- Google/Gemini endpoint proxy
- Frellmapi integration
- Custom provider support

### 3. Anime Character Integration
- Interactive anime girl named "Vex"
- Response animations during API calls
- Status indicators through character expressions
- Loading states visualization

### 4. Dashboard Features
- Key configuration panel
- Usage statistics
- Health status
- Request history
- Provider settings

### 5. Local Operation
- Runs on localhost:3000
- No external dependencies
- File-based configuration
- Electron-like desktop experience

## Technical Implementation

### Backend (Node.js/Express)
```typescript
// Key Rotation Logic
class KeyManager {
  private keys: ApiKey[]
  private currentKeyIndex: number
  
  getNextKey(): ApiKey { ... }
  markKeyExhausted(key: string): void { ... }
  rotateToNext(): ApiKey { ... }
}

// Provider Router
class ProviderRouter {
  route(request: ProxyRequest): ProxyResponse {
    const key = keyManager.getNextKey()
    return makeRequest(key, request)
  }
}
```

### Frontend (React/Vue)
- Anime character with CSS animations
- Real-time status updates
- Settings management
- Visual key rotation indicator

## Installation & Usage

### Quick Start
```bash
# Clone and install
git clone https://github.com/yourname/heyx-vex.git
cd heyx-vex
npm install

# Configure keys
cp data/config.example.json data/config.json
# Edit config.json with your API keys

# Start
npm run dev
```

### Desktop Mode
```bash
# Build and run as desktop app
npm run build
npm run electron
```

## Configuration Schema
```json
{
  "apiKeys": [
    {
      "provider": "openai",
      "key": "sk-...",
      "quota": 100,
      "used": 0,
      "enabled": true
    }
  ],
  "providers": {
    "openai": { "enabled": true },
    "anthropic": { "enabled": true },
    "google": { "enabled": true }
  },
  "frellmapi": {
    "apiKey": "",
    "enabled": true
  },
  "port": 3000
}
```

## Development Plan

### Phase 1: Core Proxy (Week 1)
- [ ] Project setup
- [ ] Express server foundation
- [ ] Key manager with rotation logic
- [ ] Health check endpoint

### Phase 2: Provider Support (Week 2)
- [ ] OpenAI proxy
- [ ] Anthropic proxy
- [ ] Google proxy
- [ ] Frellmapi integration

### Phase 3: Dashboard (Week 3)
- [ ] React/Vue frontend
- [ ] Key management UI
- [ ] Usage statistics
- [ ] Health dashboard

### Phase 4: Anime Character (Week 4)
- [ ] Character design (SVG)
- [ ] Animation system
- [ ] Interactive elements
- [ ] Integration with dashboard

### Phase 5: Polish & Release (Week 5)
- [ ] Testing
- [ ] Documentation
- [ ] Build scripts
- [ ] GitHub release

## Next Steps
1. Create GitHub repository
2. Push initial project structure
3. Set up development environment
4. Begin Phase 1 implementation

---

## User's Choice Required:
What should the GitHub repository name be?

Options:
1. `heyx-vex` (username: yourgithubusername/heyx-vex)
2. `hey-vex` 
3. `vex-proxy`
4. `ai-key-manager`
5. Other suggestion?