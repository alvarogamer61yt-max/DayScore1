# Añade al AndroidManifest el enlace dayscore://unirse (para abrir invitaciones de clubes).
import re, sys
p = 'android/app/src/main/AndroidManifest.xml'
s = open(p, encoding='utf-8').read()
if 'android:scheme="dayscore"' in s:
    print('Manifest ya parcheado'); sys.exit(0)
f = '''
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="dayscore" android:host="unirse" />
            </intent-filter>
'''
i = s.index('</activity>')
s = s[:i] + f + '        ' + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('Manifest parcheado')
