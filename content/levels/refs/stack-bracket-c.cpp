#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    int open = 0, del = 0;
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '(') {
            ++open;
        } else {
            if (open > 0) --open;
            else ++del;
        }
    }
    cout << (open + del) << '\n';
    return 0;
}
