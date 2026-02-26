# 🚀 GitLane: The Ultimate Mobile Git Command Center



**GitLane** is not just another Git viewer. It is a desktop-grade version control system engineered specifically for mobile hardware. Built to thrive in **fully air-gapped** environments, GitLane's **Unique Selling Proposition (USP)** is its seamless **Peer-to-Peer (P2P) Offline Communication**, empowering developers to sync entire repositories device-to-device without a single byte of internet.

---

## 🏆 The USP: P2P Offline Sync
> **"What if you could 'Airdrop' an entire Git repository including its full history, branches, and tags?"**

GitLane's standout feature is its ability to synchronize repositories between devices without an internet connection. By leveraging local network discovery and peer-to-peer data streaming, GitLane removes the central server from the equation, making it the only real choice for high-stakes, offline development.

---

## 📖 Table of Contents
- [The Problem](#-the-problem)
- [The GitLane Solution](#-the-gitlane-solution)
- [Why GitLane?](#-why-gitlane)
- [Key Features](#-key-features)
  - [True Offline Git Engine](#true-offline-git-engine)
  - [The Conflict Resolver](#the-conflict-resolver)
  - [Mobile-First Interaction](#mobile-first-interaction)
  - [P2P Repository Sync](#p2p-repository-sync)
- [System Architecture](#-system-architecture)
- [Technical Deep Dive](#-technical-deep-dive)
- [Performance & Brownie Points](#-performance--brownie-points)
- [Installation & Setup](#-installation--setup)

---

## 🌪️ The Problem
Current mobile Git clients fall into three traps:
1.  **Cloud Dependency**: Most are merely wrappers around GitHub/GitLab APIs. If you're offline, your workflow is dead.
2.  **Surface-Level Features**: They allow you to browse code but fail at real Git operations like staging, branching, or merging.
3.  **The Conflict Wall**: Resolving merge conflicts on a 6-inch screen is traditionally a nightmare, often leading to broken repositories or lost work.

---

## 💡 The GitLane Solution
GitLane treats your smartphone as a **first-class development machine**. By implementing a specialized Filesystem Adapter (`repo-fs`) and a robust Git wrapper (`gitlib`), we provide a local repository environment that is 100% compatible with desktop Git. 

---

## 🚀 Why GitLane?

| Feature | Most Mobile Git Apps | GitLane |
| :--- | :--- | :--- |
| **Offline Support** | ❌ (Cloud dependent) | ✅ **100% Offline Core** |
| **Merge Handling** | ❌ (Limited/Broken) | ✅ **Advanced 3-way Resolver** |
| **P2P Sharing** | ❌ (Requires GitHub) | ✅ **Proprietary Offline P2P** |
| **Performance** | ⚠️ (Sluggish on large repos) | ⚡ **Buffered FS Adapter** |
| **Desktop Parity** | ❌ (Basic viewing only) | ✅ **Full Git Lifecycle** |

---

## ✨ Key Features

### 📦 True Offline Git Engine
*   **Atomic Operations**: Every action (commit, checkout, tag) is implemented with atomicity to prevent repository corruption during mobile crashes.
*   **Zero-Internet Required**: Complete Git repository lifecycle management—from `init` to `log`—happens entirely on-device.
*   **Object-Store Integrity**: Direct manipulation of Git objects ensures your mobile commits move seamlessly to your desktop via `.git` transfer.

### ⚔️ The Conflict Resolver (Our Crown Jewel)
Merge conflicts are the biggest barrier to mobile dev. GitLane breaks this barrier with:
*   **Triple-Perspective UI**: Toggle between **Current (Ours)**, **Incoming (Theirs)**, and the **Resolved Result** mid-merge.
*   **Touch-Optimized Staging**: Swipe-based selection of conflict hunks.
*   **Live Preview**: A syntax-highlighted editor shows exactly what your code will look like post-merge before you finalize the commit.

### 📱 Mobile-First Interaction
*   **Aesthetic Dashboards**: A premium, GitHub-inspired Dark Mode using HSL palettes and glassmorphism (via `expo-blur`).
*   **Gesture Workflows**: Swipe files to stage/unstage. Tap a branch to switch with instant status matrix feedback.
*   **Pro Editor**: High-performance syntax highlighting and file search optimized for mobile RAM constraints.

### 🌐 P2P Offline Sync: Our Ultimate USP
*   **Zero-Internet Sync**: While every other app requires a push/pull to a remote cloud server, GitLane allows you to **broadcast your repository** to nearby devices.
*   **Infrastructure-less Collaboration**: Perfect for hackathons, natural disaster scenarios, or remote field work.
*   **Local Network Protocols**: Utilizes MDNS discovery and high-speed local TCP streams to transfer repository chunks seamlessly.
*   **Air-Gapped Collaboration**: Perfect for environments where the cloud is inaccessible or security is paramount.

---

## 🏗️ System Architecture

GitLane uses a modular **Monorepo** approach to ensure scalability and separation of concerns:

```mermaid
graph TD
    A[GitLane App - React Native/Expo] --> B[@repo/gitlib]
    A --> C[@repo/repo-fs]
    A --> D[@repo/p2p]
    B --> E[Isomorphic-Git]
    C --> F[Expo FileSystem API]
    D --> G[Local Network Protocols]
```

### Module Breakdown:
*   **`apps/gitlane`**: The UI/UX layer featuring file-based routing and gesture-driven screens.
*   **`packages/gitlib`**: The brain. Standardizes Git commands and implements the complex "Conflict Detection" logic.
*   **`packages/repo-fs`**: The heart. A custom Node-compatible `fs` adapter that makes mobile storage "look" like a standard disk to Git.
*   **`packages/p2p`**: The bridge. Handles peer discovery and chunked repository transfer.

---

## 🔬 Technical Deep Dive

### High-Performance File Management
Unlike standard apps that read/write small files individually, GitLane's `repo-fs` is optimized for the thousands of small files found in a `.git` store. It uses buffered I/O and transaction-safe writing to ensure that even a 200MB repository feels snappy.


---

## 🏆 Performance & Brownie Points
*   ✅ **Massive Repo Support**: Stable performance on repos with 10k+ commits.
*   ✅ **Memory Efficiency**: Packfile handling and delta compression strategies optimized for mobile silicon.
*   ✅ **Safety First**: Transaction logging and repository health monitoring prevent data loss.
*   ✅ **Natural Language**: Search through commits and files using human-readable queries.

---

## 🚀 Installation & Setup

1.  **Clone the Monorepo**:
    ```bash
    git clone https://github.com/SPIT-Hackathon-2026/42.git
    cd 42
    ```
2.  **Install Global Dependencies**:
    ```bash
    npm install
    ```
3.  **Launch the Command Center**:
    ```bash
    cd apps/gitlane
    npx expo start
    ```

---

## 🤝 The Team
**GitLane** was developed for the **SPIT Hackathon 2026** to prove that mobile devices aren't just for consumption—they're for creation.

---

[![React Native](https://img.shields.io/badge/React_Native-v0.74+-61dafb.svg?style=flat-square&logo=react)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo-v51+-000000.svg?style=flat-square&logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-v5.0+-3178c6.svg?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
