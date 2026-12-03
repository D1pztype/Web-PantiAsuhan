// ============================================================================
// CLIENT API WRAPPER -> PHP BACKEND (api.php)
// ============================================================================

async function apiRequest(action, method = 'GET', body = null) {
  const url = `api.php?action=${encodeURIComponent(action)}`;
  const options = {
    method,
    credentials: 'same-origin',
    headers: {},
  };

  if (body !== null) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, options);
  } catch (err) {
    throw new Error('Tidak dapat terhubung ke server PHP. Pastikan membuka lewat server PHP (http://127.0.0.1:8000).');
  }

  const rawText = await response.text();
  if (rawText.trim().startsWith('<?php')) {
    throw new Error('Server saat ini tidak menjalankan PHP (mis. Live Server :5500). Jalankan start-server.bat atau XAMPP lalu buka http://127.0.0.1:8000.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Respon server PHP tidak valid.');
  }

  if (!response.ok || parsed.ok === false) {
    const err = new Error(parsed.message || 'Permintaan gagal.');
    err.status = response.status;
    throw err;
  }

  return parsed;
}

async function apiUploadFile(action, formData) {
  const url = `api.php?action=${encodeURIComponent(action)}`;
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      body: formData,
    });
  } catch (err) {
    throw new Error('Tidak dapat terhubung ke server PHP. Pastikan membuka lewat server PHP (http://127.0.0.1:8000).');
  }

  const rawText = await response.text();
  if (rawText.trim().startsWith('<?php')) {
    throw new Error('Server saat ini tidak menjalankan PHP. Jalankan start-server.bat lalu buka http://127.0.0.1:8000.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Respon server PHP tidak valid.');
  }

  if (!response.ok || parsed.ok === false) {
    const err = new Error(parsed.message || 'Upload gagal.');
    err.status = response.status;
    throw err;
  }

  return parsed;
}
