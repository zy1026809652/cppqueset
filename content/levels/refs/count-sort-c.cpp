#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    const int OFFSET = 500;
    int cnt[1001] = {0};
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++cnt[x + OFFSET];
    }
    int distinct = 0, mode = -500, modeCnt = -1;
    int target = (n - 1) / 2 + 1;
    int pref = 0, med = 0;
    bool gotMed = false;
    for (int i = 0; i <= 1000; ++i) {
        if (cnt[i] > 0) ++distinct;
        if (cnt[i] > modeCnt) {
            modeCnt = cnt[i];
            mode = i - OFFSET;
        }
        pref += cnt[i];
        if (!gotMed && pref >= target) {
            med = i - OFFSET;
            gotMed = true;
        }
    }
    cout << distinct << ' ' << med << ' ' << mode << '\n';
    return 0;
}
