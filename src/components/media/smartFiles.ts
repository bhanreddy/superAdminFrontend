import { Platform } from 'react-native';
import * as Picker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

export const root = '/api/super-admin/media/smartqr/v2/pools';
export const template = 'placement_id,book_id,chapter_id,concept_id,title,page\n';
const excelType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export async function pickWorkbook() {
  const result = await Picker.getDocumentAsync({ type: excelType, copyToCacheDirectory: true });
  if (result.canceled) return;
  const file = result.assets[0];
  if (!/\.xlsx$/i.test(file.name) || (file.size || 0) > 1048576)
    throw Error('Choose a SmartQR .xlsx file up to 1 MB.');
  const workbook =
    Platform.OS === 'web'
      ? file.uri.split(';base64,')[1]
      : await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
  if (!workbook || workbook.length > 1398104)
    throw Error('Cannot read this workbook. Save it as .xlsx and retry.');
  return { name: file.name, workbook };
}
export async function pickCsv() {
  const result = await Picker.getDocumentAsync({
    type: ['text/csv', 'text/plain', 'application/vnd.ms-excel'],
  });
  if (result.canceled) return;
  const file = result.assets[0];
  if ((file.size || 0) > 95000) throw Error('Split the file into batches of at most 500 rows and 95 KB.');
  return file.file ? file.file.text() : FileSystem.readAsStringAsync(file.uri);
}
export async function save(name: string, bytes: string | ArrayBuffer) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(
      new Blob([bytes], {
        type: typeof bytes === 'string' ? 'text/csv' : name.endsWith('.xlsx') ? excelType : 'application/zip',
      }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw Error('File sharing is unavailable on this device.');
  const path = FileSystem.cacheDirectory + name;
  if (typeof bytes === 'string') await FileSystem.writeAsStringAsync(path, bytes);
  else {
    const data = new Uint8Array(bytes),
      alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let encoded = '';
    for (let i = 0; i < data.length; i += 3) {
      const b = (data[i] << 16) | ((data[i + 1] || 0) << 8) | (data[i + 2] || 0);
      encoded +=
        alphabet[b >> 18] +
        alphabet[(b >> 12) & 63] +
        (i + 1 < data.length ? alphabet[(b >> 6) & 63] : '=') +
        (i + 2 < data.length ? alphabet[b & 63] : '=');
    }
    await FileSystem.writeAsStringAsync(path, encoded, { encoding: FileSystem.EncodingType.Base64 });
  }
  await Sharing.shareAsync(path);
}
export const downloadTemplate = () => save('NexMaxx-pages.csv', template);
export const saveBundle = (release: string, encoded: string) =>
  saveEncoded('SmartQR-' + release + '.zip', encoded);
export async function saveWorkbook(name: string, encoded: string) {
  if (!/^SmartQR-[A-Za-z0-9_-]+\.xlsx$/.test(name) || !encoded)
    throw Error('Invalid Excel download. Refresh the pool and retry.');
  await saveEncoded(name, encoded, excelType);
}
async function saveEncoded(name: string, encoded: string, mimeType = 'application/zip') {
  if (Platform.OS === 'web') {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    await save(name, bytes.buffer as ArrayBuffer);
  } else {
    if (!(await Sharing.isAvailableAsync())) throw Error('File sharing is unavailable on this device.');
    const path = FileSystem.cacheDirectory + name;
    await FileSystem.writeAsStringAsync(path, encoded, { encoding: FileSystem.EncodingType.Base64 });
    await Sharing.shareAsync(path, { mimeType });
  }
}
