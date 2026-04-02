# 2048 Web Game

## Project Overview

This is a minimal 2048 browser game built with plain HTML, CSS, and JavaScript.
It runs by double-clicking `index.html` and can be deployed directly to GitHub Pages.

## Local Run

1. Download or clone this project to your computer.
2. Open the project folder.
3. Double-click `index.html` in a browser.

No backend, package manager, or build step is required.

## How To Play

- Use the keyboard arrow keys to move all tiles.
- Tiles with the same number merge when they collide.
- Each merge increases your score.
- Reach the `2048` tile to win.
- If no moves remain, the game is over.
- Click `Restart` to start a new round at any time.

## Deploy To GitHub Pages

1. Create a new GitHub repository.
2. Upload these files to the repository root:
   - `index.html`
   - `style.css`
   - `script.js`
   - `README.md`
3. Push the repository to GitHub.
4. Open the repository on GitHub.
5. Go to `Settings` -> `Pages`.
6. In `Build and deployment`, choose:
   - Source: `Deploy from a branch`
   - Branch: `main` (or your default branch)
   - Folder: `/ (root)`
7. Save the settings and wait for GitHub Pages to publish the site.

After deployment, GitHub will provide a public URL for the game.

## GitHub Pages Compatibility Check

- Home page file is `index.html`
- All resource paths are relative
- No backend is required
- No npm or build tools are required
- The project is ready for static hosting
