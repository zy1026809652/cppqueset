#include <bits/stdc++.h>
using namespace std;

vector<long long> a, tmp;
long long decCnt = 0;

void mergeSort(int l, int r) {
    if (l >= r) return;
    int mid = l + (r - l) / 2;
    mergeSort(l, mid);
    mergeSort(mid + 1, r);
    int i = l, j = mid + 1, k = l;
    while (i <= mid && j <= r) {
        if (a[i] <= a[j]) tmp[k++] = a[i++];
        else { decCnt += mid - i + 1; tmp[k++] = a[j++]; }
    }
    while (i <= mid) tmp[k++] = a[i++];
    while (j <= r) tmp[k++] = a[j++];
    for (int t = l; t <= r; ++t) a[t] = tmp[t];
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    a.resize(n);
    tmp.resize(n);
    map<long long, long long> freq;
    for (int i = 0; i < n; ++i) {
        cin >> a[i];
        freq[a[i]]++;
    }
    long long eqCnt = 0;
    for (auto it = freq.begin(); it != freq.end(); ++it) {
        long long c = it->second;
        eqCnt += c * (c - 1) / 2;
    }
    mergeSort(0, n - 1);
    long long total = 1LL * n * (n - 1) / 2;
    long long incCnt = total - decCnt - eqCnt;
    cout << incCnt << ' ' << decCnt << '\n';
    return 0;
}
