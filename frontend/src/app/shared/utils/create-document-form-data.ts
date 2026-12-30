export async function createDocumentFormData(file: File): Promise<FormData> {
  // WebKit bug 319985: a disk-backed File can be sent with an empty body.
  const content = new Blob([await file.arrayBuffer()], { type: file.type });
  const data = new FormData();
  data.append('file', content, file.name);

  return data;
}
