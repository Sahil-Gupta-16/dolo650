# GitLane Mobile Application 📱

> The front-end shell for the GitLane ecosystem.

This directory contains the **Expo** implementation of GitLane. It coordinates the core packages (`gitlib`, `repo-fs`, `p2p`) into a seamless, high-performance mobile experience.

## ✨ Highlights
- **File-Based Routing**: Powered by `expo-router` for a web-like navigation experience on mobile.
- **Glassmorphism UI**: High-fidelity dark mode with `expo-blur`.
- **Pro Editor**: Full code editing capabilities with syntax highlighting.
- **Git Dashboard**: Real-time status matrix visualization.

## 🏃 Running Locally

Ensure you have your dependencies installed from the root:

```bash
# from root
npm install

# inside apps/gitlane
npx expo start
```

## 🏗 Structure
- `src/app`: Application routes and layouts.
- `src/components`: UI components (Homescreen, Folder Structure, Merge Conflict Resolver).
- `src/hooks`: Custom hooks for repository state and auth.

For the full architectural vision, see the [Root README](../../README.md).
