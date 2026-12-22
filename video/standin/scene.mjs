export default { name: 'standin', url: 'video/standin/index.html', audioSeconds: 12, async run(d) {
  await d.skipUntil('!!window.go', 5); await d.eval(() => window.go()); await d.rec(); await d.wait(4);
} };
