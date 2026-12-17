import { basename } from 'node:path';
import { z } from 'zod';
export const MAX_FILE_BYTES=5*1024*1024;
export const MAX_REQUEST_FILE_BYTES=25*1024*1024;
export class FileValidationError extends Error { constructor(message:string,public status=422){super(message);} }
export const mediaId=z.string().min(1).max(191);
export function inspectFile(file:Express.Multer.File | undefined,allowVideo=false) {
  if(!file || !file.buffer.length) throw new Error('Choose one non-empty JPEG, PNG or PDF file.');
  const buffer=file.buffer;
  const mp4=allowVideo && buffer.length>=16 && buffer.subarray(4,8).toString('ascii')==='ftyp' && ['isom','iso2','mp41','mp42','avc1','M4V '].includes(buffer.subarray(8,12).toString('ascii'));
  const webm=allowVideo && buffer.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) && buffer.subarray(0,4096).includes(Buffer.from('webm'));
  const video=mp4||webm;
  const limit=video?MAX_REQUEST_FILE_BYTES:MAX_FILE_BYTES;
  if(buffer.length>limit) throw new FileValidationError(`The ${video?'video':'file'} must be ${video?25:5} MB or smaller.`,413);
  const kind=buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? {mime:'image/png',extension:'.png'} : buffer[0]===255 && buffer[1]===216 && buffer[2]===255 ? {mime:'image/jpeg',extension:'.jpg'} : buffer.subarray(0,5).toString('ascii')==='%PDF-' ? {mime:'application/pdf',extension:'.pdf'} : mp4?{mime:'video/mp4',extension:'.mp4'}:webm?{mime:'video/webm',extension:'.webm'}:null;
  if(!kind || file.mimetype!==kind.mime) throw new Error(allowVideo?'File content and type must match JPEG, PNG, PDF, MP4 or WebM.':'File content and type must match JPEG, PNG or PDF.');
  const originalName=Array.from(basename(file.originalname.replaceAll('\\','/'))).filter(character=>character.charCodeAt(0)>31 && character.charCodeAt(0)!==127).slice(0,120).join('') || `document${kind.extension}`;
  return {...kind,originalName};
}
