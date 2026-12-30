function toLines(string) {
  return string.split(/\r?\n/).filter(Boolean);
}

export {
  toLines,
};
