# Goldan Studio

Customer print-order website and admin dashboard.

## Deploy on Render
1. Push all project files to your GitHub repository, keeping `server.js`, `package.json`, and `public/` at the repository root.
2. In Render, choose **New + → Web Service**, connect the GitHub repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`.
4. Add environment variable `ADMIN_PASSWORD` with a strong, unique password. Never use the example/default password.
5. For durable orders and uploaded files, attach a persistent disk and set `DATA_DIR` to its mount path (for example `/var/data`). Mount path must be writable.
6. Deploy. Customer site opens at the service URL; admin dashboard is at `/admin`.

## Important
- The sample print rates shown on the customer page are illustrative. Confirm your actual shop rates before accepting paid orders.
- Upload limit: 8 files, 15 MB each; supported: PDF, JPG, JPEG, PNG, WEBP.
- This starter stores order metadata in a JSON file and uploads on disk. It is not a production-grade database. Back up the persistent disk.
- Browser print support is not the same as direct printer control. Admin must open/download files and print using the shop computer.
- Do not ask customers to upload sensitive documents unless necessary. Restrict admin access and protect the hosting account.
