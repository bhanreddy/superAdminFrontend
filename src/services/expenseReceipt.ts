import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File as LocalFile } from 'expo-file-system';

export type ExpenseReceipt = {
  uri: string;
  name: string;
  type: string;
  file?: Blob;
};

// Phone file providers and browsers can return a blank or incorrect MIME type.
// Read only the signature. The upload endpoint independently checks the bytes.
async function readHeader(asset: DocumentPicker.DocumentPickerAsset) {
  if (Platform.OS === 'web') {
    if (!asset.file) throw new Error('Missing browser file');
    return new Uint8Array(await asset.file.slice(0, 12).arrayBuffer());
  }
  const handle = new LocalFile(asset.uri).open();
  try {
    return handle.readBytes(12);
  } finally {
    handle.close();
  }
}

function imageFormat(bytes: Uint8Array) {
  const header = String.fromCharCode(...bytes);
  if (header.startsWith('\xff\xd8\xff')) return { type: 'image/jpeg', name: 'receipt.jpg' };
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return { type: 'image/png', name: 'receipt.png' };
  if (header.startsWith('RIFF') && header.slice(8) === 'WEBP') return { type: 'image/webp', name: 'receipt.webp' };
  throw new Error('Choose a JPG, PNG or WebP receipt. Other image formats must be converted first.');
}

export function releaseReceipt(uri?: string) {
  if (Platform.OS === 'web' && uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}

export async function pickExpenseReceipt(): Promise<ExpenseReceipt | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['image/jpeg', 'image/png', 'image/webp'],
    copyToCacheDirectory: true,
    base64: false,
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) return null;
  try {
    const bytes = await readHeader(asset).catch(() => {
      throw new Error('Could not read this receipt. Choose a local copy of the image.');
    });
    const format = imageFormat(bytes);
    const file = asset.file;
    return {
      uri: asset.uri,
      ...format,
      file: file && file.type !== format.type ? file.slice(0, file.size, format.type) : file,
    };
  } catch (error) {
    releaseReceipt(asset.uri);
    throw error;
  }
}
