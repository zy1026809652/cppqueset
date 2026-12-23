#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    long long passes = 0, swaps = 0;
    for (int i = 0; i < n - 1; ++i) {
        bool swapped = false;
        ++passes;
        for (int j = 0; j < n - 1 - i; ++j) {
            if (a[j] > a[j + 1]) {
                swap(a[j], a[j + 1]);
                ++swaps;
                swapped = true;
            }
        }
        if (!swapped) break;
    }
    cout << passes << ' ' << swaps << '\n';
    return 0;
}
