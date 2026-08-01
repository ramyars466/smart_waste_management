import re
with open(r'C:\Users\RAMYA RS\.gemini\antigravity\brain\81c478d1-a42a-464d-be83-ef2e4a5777ec\.system_generated\tasks\task-1983.log') as f:
    text = f.read()
models = re.findall(r'"name": "(models/gemini[^"]*)"', text)
print(models)
