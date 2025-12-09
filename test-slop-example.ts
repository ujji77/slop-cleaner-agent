// This file has intentional slop for testing

export function processUserData(data: unknown[]) {
  const results = [];
  
  if (data) {
    for (const item of data) {
      results.push(item);
    }
  }
  
  return results;
}

export function getUserData(id: string) {
  return null;
}
