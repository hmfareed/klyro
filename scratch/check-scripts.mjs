import http from 'node:http';

const token = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiI2YWJiODVhMzU5MzM3NzBhYjI2ODg5Y2IiLCJlbWFpbCI6Imhtb2hhbW1lZGZhcmVlZG1hbmRlZXlhQGdtYWlsLmNvbSIsIm5hbWUiOiJNb2hhbW1lZCBGYXJlZWQgSGFydW5hIiwidXNlcm5hbWUiOiJobWZhcmVlZCIsInBsYXRmb3JtUm9sZSI6InVzZXIiLCJvbmJvYXJkaW5nQ29tcGxldGVkIjp0cnVlLCJpYXQiOjE3OTA3NTg5MTksImV4cCI6MTc5MTM2MzcxOX0.QsAtsPryuv7T1RoshMfbeC80_GxIUFk-DeZPmmsVKIk';

http.get('http://localhost:3000/workspace', { headers: { Cookie: 'klyro_session=' + token } }, (res) => {
  let b = '';
  res.on('data', d => b += d);
  res.on('end', () => {
    const scripts = b.match(/src="[^"]+"/g) || [];
    console.log('Script tags count:', scripts.length);
    scripts.forEach(s => console.log(s));
  });
});
