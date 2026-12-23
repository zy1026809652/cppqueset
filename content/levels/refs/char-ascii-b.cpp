#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    getline(cin, s);
    if (!s.empty() && s.back() == '\r') s.pop_back();
    int cnt[128] = {};
    for (size_t i = 0; i < s.size(); ++i) {
        unsigned char c = (unsigned char)s[i];
        if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) cnt[c]++;
    }
    int bestC = -1, bestV = 0;
    for (int c = 0; c < 128; ++c) {
        if (cnt[c] > bestV) {
            bestV = cnt[c];
            bestC = c;
        }
    }
    if (bestC == -1) cout << "NONE 0\n";
    else cout << (char)bestC << ' ' << bestV << '\n';
    return 0;
}
